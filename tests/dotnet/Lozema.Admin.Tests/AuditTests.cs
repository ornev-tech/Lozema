using System.Net;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Serenity.Abstractions;
using Serenity.ComponentModel;
using Serenity.Data;
using Serenity.Data.Mapping;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>SEC-14: every change of people, roles and rights is written with the values before and after, and no secret is.</summary>
public sealed partial class AuditTests(AdminServer server)
{
    private const string Security = AdministrationPermissions.Security;

    [Fact]
    public async Task A_change_is_written_with_who_what_when_and_both_values()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await SaveAsync(admin, "User/Create", new { Entity = new { Username = "test-audited", DisplayName = "سارة", AdminServer.Password } });
        await SaveAsync(admin, "User/Update", new { EntityId = person, Entity = new { DisplayName = "Sara (2026)", Email = "sara@example.com" } });
        await SaveAsync(admin, "User/Update", new { EntityId = person, Entity = new { Email = "", IsActive = 0 } });
        // Saving what is there already is no change.
        await SaveAsync(admin, "User/Update", new { EntityId = person, Entity = new { DisplayName = "Sara (2026)" } });

        var entries = Entries("Administration.User", person);
        Assert.Equal(["Insert", "Update", "Update"], entries.Select(e => e.Action));
        Assert.All(entries, e => Assert.Equal((AdminServer.Administrator, "test-audited"), (e.Username, e.RecordName)));
        Assert.All(entries, e => Assert.InRange(e.Time!.Value, DateTime.UtcNow.AddMinutes(-5), DateTime.UtcNow.AddSeconds(5)));

        Assert.Equal(["Username: > test-audited", "DisplayName: > سارة", "Source: > site", "IsActive: > True"], entries[0].Changes!.Select(Line));
        Assert.Equal(["DisplayName: سارة > Sara (2026)", "Email: > sara@example.com"], entries[1].Changes!.Select(Line));
        Assert.Equal(["Email: sara@example.com >", "IsActive: True > False"], entries[2].Changes!.Select(Line));
    }

    /// <summary>The page shows what is stored, so every name in it must have words in both languages.</summary>
    [Fact]
    public async Task The_page_is_for_those_with_the_right_and_names_everything_that_is_stored()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await SaveAsync(admin, "User/Create", new { Entity = new { Username = "test-audit-page", DisplayName = "<script>", AdminServer.Password } });
        await SaveAsync(admin, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [Security] = true } });
        await SaveAsync(admin, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [Security] = false } });

        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        using var refused = await stranger.GetAsync(new Uri("/audit", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
        Assert.DoesNotContain("href=\"/audit\"", await stranger.GetStringAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);

        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
        var stored = connection.List<AuditEntryRow>(q => q.SelectTableFields().Where(AuditEntryRow.Fields.RecordType.NotIn("Test.TestGoods", "Test.Day", "Test.Values")));
        // Not the administrator: the language stays with the person, and other tests read the administrator's messages in Arabic.
        server.AddPerson("test-audit-reader");
        var readerId = connection.First<UserRow>(q => q.Select(UserRow.Fields.UserId).Where(UserRow.Fields.Username == "test-audit-reader")).UserId!.Value;
        await SaveAsync(admin, "UserPermission/Update", new { UserId = readerId, Rights = new Dictionary<string, bool> { [AuditPermissions.Read] = true } });
        using var reader = await server.SignedInAsync("test-audit-reader");
        foreach (var language in new[] { "ar", "en" })
        {
            using var form = await AdminServer.PostAsync(reader, "/account/language", ("language", language), ("returnUrl", "/"));
            var page = await reader.GetStringAsync(new Uri("/audit", UriKind.Relative), TestContext.Current.CancellationToken);
            var names = JsonNode.Parse(NamesInPage().Match(page).Groups[1].Value)!["Names"]!;
            // Their changes are not recorded, but the export of their lists is, in whatever order the tests run.
            foreach (var exported in new[] { "Audit.AuditEntry", "Sales.Refund", "Inventory.StockMovement" })
                Assert.True(names["Types"]![exported] is not null, $"{language}: no name for the type {exported}");
            foreach (var entry in stored)
            {
                Assert.True(names["Actions"]![entry.Action!] is not null, $"{language}: no name for the action {entry.Action}");
                var type = names["Types"]![entry.RecordType!];
                Assert.True(type is not null, $"{language}: no name for the type {entry.RecordType}");
                foreach (var change in entry.Changes!)
                    Assert.True((type["Fields"]![change.Field] ?? names["Fields"]![AuditNames.KindOf(change.Field)]) is not null, $"{language}: no name for {entry.RecordType}.{change.Field}");
            }
            Assert.Equal(language == "ar" ? "متاح للبيع" : "On sale", (string?)names["Types"]!["Sales.Product"]!["Values"]!["Status"]!["active"]);
            Assert.Equal(language == "ar" ? "عرض الطلبات التي أضافها" : "See the orders they added", (string?)names["Rights"]!["Orders:View"]);
        }

        using var people = await AdminServer.CallAsync(reader, "/Services/Audit/AuditEntry/People", "{}");
        Assert.Contains(JsonNode.Parse(await people.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!["Entities"]!.AsArray(),
            one => (string?)one!["Username"] == AdminServer.Administrator);
    }

    [GeneratedRegex("<script type=\"application/json\" id=\"page-data\">(.*?)</script>", RegexOptions.Singleline)]
    private static partial Regex NamesInPage();

    [Fact]
    public async Task Roles_and_rights_are_written_as_what_was_added_and_taken()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await SaveAsync(admin, "User/Create", new { Entity = new { Username = "test-audited-roles", DisplayName = "x", AdminServer.Password } });
        var role = await SaveAsync(admin, "Role/Create", new { Entity = new { RoleKey = "audited", RoleName = "مدقق" } });
        await SaveAsync(admin, "RolePermission/Update", new { RoleId = role, Rights = new[] { Security } });
        await SaveAsync(admin, "UserRole/Update", new { UserId = person, Roles = new[] { role } });
        await SaveAsync(admin, "UserRole/Update", new { UserId = person, Roles = new[] { role } });
        await SaveAsync(admin, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [Security] = true } });
        await SaveAsync(admin, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [Security] = false } });
        await SaveAsync(admin, "Role/Update", new { EntityId = role, Entity = new { RoleName = "مراجع" } });
        await SaveAsync(admin, "UserRole/Update", new { UserId = person, Roles = Array.Empty<int>() });
        await SaveAsync(admin, "Role/Delete", new { EntityId = role });

        var ofPerson = Entries("Administration.User", person).Skip(1).ToList();
        Assert.All(ofPerson, e => Assert.Equal("PermissionChange", e.Action));
        Assert.Equal(["Roles: > audited", $"GrantedRights: > {Security}", $"GrantedRights: {Security} >", $"RefusedRights: > {Security}", "Roles: audited >"],
            ofPerson.SelectMany(e => e.Changes!).Select(Line));
        // The role is called what it was called then.
        Assert.Equal("مدقق", ofPerson[0].Changes![0].NewText);
        Assert.Equal("مراجع", ofPerson[^1].Changes![0].OldText);

        var ofRole = Entries("Administration.Role", role);
        Assert.Equal(["Insert", "PermissionChange", "Update", "Delete"], ofRole.Select(e => e.Action));
        Assert.Equal(["RoleName: مدقق > مراجع"], ofRole[2].Changes!.Select(Line));
        Assert.Equal(["RoleKey: audited >", "RoleName: مراجع >", $"Rights: {Security} >"], ofRole[3].Changes!.Select(Line));
    }

    /// <summary>The second part writes an entry and gives up before the end, as a request does when a later rule refuses.</summary>
    [Fact]
    public async Task A_refused_change_leaves_no_entry()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await SaveAsync(admin, "User/Create", new { Entity = new { Username = "test-audited-refused", DisplayName = "x", AdminServer.Password } });
        using var refused = await AdminServer.CallAsync(admin, "/Services/Administration/UserRole/Update", JsonSerializer.Serialize(new { UserId = person, Roles = (int[])[999_999] }));
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);

        using (var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>())
        using (var work = new UnitOfWork(connection))
        {
            server.Services.GetRequiredService<AuditLog>().Write(work.Connection, "Update", "Administration.User", person, "x", [new() { Field = "DisplayName", New = "y" }]);
        }
        Assert.Equal(["Insert"], Entries("Administration.User", person).Select(e => e.Action));
    }

    /// <summary>Somebody else changes the record after this request read it and before it saves. The value before is the one that was replaced.</summary>
    [Fact]
    public async Task The_value_before_is_right_when_two_people_save_at_once()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var role = await SaveAsync(admin, "Role/Create", new { Entity = new { RoleKey = "audited-race", RoleName = "first" } });
        await using var other = new NpgsqlConnection(server.Database.ConnectionString);
        await other.OpenAsync(TestContext.Current.CancellationToken);
        await using var transaction = await other.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await using (var command = new NpgsqlCommand($"""UPDATE "Roles" SET "RoleName" = 'second' WHERE "RoleId" = {role}""", other, transaction))
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);

        var saving = SaveAsync(admin, "Role/Update", new { EntityId = role, Entity = new { RoleName = "third" } });
        await Task.Delay(700, TestContext.Current.CancellationToken);
        Assert.False(saving.IsCompleted);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);
        await saving;
        Assert.Equal("RoleName: second > third", Line(Entries("Administration.Role", role)[^1].Changes![0]));
    }

    [Fact]
    public async Task Passwords_secrets_and_codes_never_reach_the_log()
    {
        const string first = "Secret-Given-Pass-11", second = "Secret-Reset-Pass-22", own = "Secret-Own-Pass-33";
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await SaveAsync(admin, "User/Create", new { Entity = new { Username = "test-audited-secret", DisplayName = "x", Password = first } });
        List<string> secrets = [first, second, own, .. await StoredSecretsAsync(person)];
        await SaveAsync(admin, "User/Update", new { EntityId = person, Entity = new { Password = second } });
        secrets.AddRange(await StoredSecretsAsync(person));

        using var browser = server.Browser();
        (await AdminServer.SignInAsync(browser, "test-audited-secret", second)).Dispose();
        using var changed = await AdminServer.PostAsync(browser, "/account/password", ("current", second), ("wanted", own), ("repeated", own));
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        secrets.AddRange(await StoredSecretsAsync(person));

        var account = (UserDefinition)server.Services.GetRequiredService<IUserRetrieveService>().ById($"{person}")!;
        var factors = server.Services.GetRequiredService<SecondFactorService>();
        var key = factors.Begin(person)!;
        secrets.Add(key);
        secrets.Add((await server.Database.ReadAsync<string>($"""SELECT "ProtectedSecret" FROM "SecondFactors" WHERE "UserId" = {person}"""))!);
        var code = TimeCode.At(FromBase32(key), TimeCode.StepAt(DateTimeOffset.UtcNow));
        secrets.AddRange(factors.Confirm(account, code, null, null)!);
        secrets.AddRange(factors.NewRecoveryCodes(account));
        secrets.Add((await server.Database.ReadAsync<string>($"""SELECT string_agg("CodeHash", ' ') FROM "RecoveryCodes" WHERE "UserId" = {person}"""))!.Split(' ')[0]);
        Assert.True(factors.TurnOff(account));

        var entries = Entries("Administration.User", person);
        Assert.Equal(["Insert", "Update", "PasswordChanged", "TwoFactorEnabled", "Update", "TwoFactorDisabled"], entries.Select(e => e.Action));
        Assert.Equal(["Password: secret", "Password: secret", "RecoveryCodes: secret"], entries.Skip(1).SelectMany(e => e.Changes!).Select(Line));

        var everything = (await server.Database.ReadAsync<string>("""SELECT string_agg(e::text, ' ') FROM "AuditEntries" e"""))!;
        Assert.Contains("test-audited-secret", everything, StringComparison.Ordinal);
        Assert.True(secrets.Count > 25);
        Assert.All(secrets, secret => Assert.DoesNotContain(secret, everything, StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>A new field or a new record type is part of this test without anyone adding it.</summary>
    [Fact]
    public void Every_saved_record_is_audited_and_no_field_that_sounds_secret_is_logged()
    {
        var types = typeof(Program).Assembly.GetTypes();
        var saved = types.Where(t => t.IsClass).SelectMany(t => t.GetInterfaces()).Where(i => i.IsGenericType && i.GetGenericTypeDefinition() == typeof(ISaveHandlerAsync<>))
            .Select(i => i.GetGenericArguments()[0]).Where(row => !row.IsGenericParameter).Distinct().ToList();
        Assert.Contains(typeof(UserRow), saved);
        Assert.All(saved, row => Assert.True(row.IsDefined(typeof(DataAuditLogAttribute), false), $"{row.Name} has no DataAuditLog"));

        var logged = types.Where(t => t.IsClass && !t.IsAbstract && t.IsAssignableTo(typeof(IRow))).Select(t => (IRow)Activator.CreateInstance(t)!)
            .SelectMany(row => AuditLog.LoggedFields(row).Select(field => $"{row.GetType().Name}.{field.Name}")).ToList();
        Assert.Contains("UserRow.DisplayName", logged);
        Assert.DoesNotContain(logged, name => SoundsSecret().IsMatch(name));
    }

    [Theory]
    [InlineData("""UPDATE "AuditEntries" SET "Username" = 'x'""")]
    [InlineData("""DELETE FROM "AuditEntries" """)]
    [InlineData("""TRUNCATE "AuditEntries" """)]
    public async Task The_database_refuses_to_change_or_remove_entries(string sql)
    {
        var error = await Assert.ThrowsAsync<PostgresException>(() => server.Database.ReadAsync<int>(sql));
        Assert.Contains("audit log", error.MessageText, StringComparison.Ordinal);
    }

    /// <summary>F-021. 21:30 in UTC is already the next day in Riyadh. The reader's day is sent as two moments.</summary>
    [Fact]
    public async Task A_day_is_the_day_of_the_reader_and_filters_work_together()
    {
        await server.Database.ReadAsync<int>("""
            INSERT INTO "AuditEntries" ("Time", "Username", "Action", "RecordType", "RecordId", "RecordName", "Changes") VALUES
            ('2020-05-01T20:59:59Z', 'test-days', 'Update', 'Test.Day', '1', 'قبل', '[]'),
            ('2020-05-01T21:30:00Z', 'test-days', 'Update', 'Test.Day', '1', 'أول اليوم', '[]'),
            ('2020-05-02T20:59:59Z', 'test-days', 'Delete', 'Test.Day', '1', 'آخر اليوم', '[]'),
            ('2020-05-02T21:00:00Z', 'test-days', 'Update', 'Test.Day', '1', 'بعد', '[]')
            """);
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        object[] day = [new object[] { new[] { "Time" }, ">=", "2020-05-01T21:00:00.000Z" }, "and", new object[] { new[] { "Time" }, "<", "2020-05-02T21:00:00.000Z" }];
        var entities = await ListAsync(admin, new { EqualityFilter = new { RecordType = "Test.Day" }, Criteria = day });
        Assert.Equal(["آخر اليوم", "أول اليوم"], entities.Select(e => e.GetProperty("RecordName").GetString()));
        Assert.Equal("2020-05-01T21:30:00.000Z", entities[1].GetProperty("Time").GetString());

        Assert.Single(await ListAsync(admin, new { EqualityFilter = new { RecordType = "Test.Day", Action = "Delete" }, Criteria = day }));
        // The search follows the Arabic rules.
        Assert.Single(await ListAsync(admin, new { ContainsText = "اخر", EqualityFilter = new { RecordType = "Test.Day" }, Criteria = day }));

        // The chart counts the same entries by the same days, and follows the same filters.
        Assert.Equal(["2020-05-01 1", "2020-05-02 2", "2020-05-03 1", "2020-05-04 0"], await DaysAsync(new { From = "2020-05-01", To = "2020-05-04", TimeZone = "Asia/Riyadh", EqualityFilter = new { RecordType = "Test.Day" } }));
        Assert.Equal(["2020-05-01 2", "2020-05-02 2"], await DaysAsync(new { From = "2020-05-01", To = "2020-05-02", TimeZone = "UTC", EqualityFilter = new { RecordType = "Test.Day" } }));
        Assert.Equal(["2020-05-02 1"], await DaysAsync(new { From = "2020-05-02", To = "2020-05-02", TimeZone = "Asia/Riyadh", ContainsText = "اخر", EqualityFilter = new { RecordType = "Test.Day" }, Criteria = day }));
        Assert.Equal(AuditDays.Usual, (await DaysAsync(new { TimeZone = "Asia/Riyadh" })).Length);
        Assert.Equal(AuditDays.Most, (await DaysAsync(new { From = "2019-01-01", To = "2020-05-02", TimeZone = "Asia/Riyadh" })).Length);
        Assert.Empty(await DaysAsync(new { From = "2999-01-01", TimeZone = "Asia/Riyadh" }));

        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        using var refused = await AdminServer.CallAsync(stranger, "/Services/Audit/AuditEntry/CountByDay", """{"TimeZone":"UTC"}""");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
        using var nowhere = await AdminServer.CallAsync(admin, "/Services/Audit/AuditEntry/CountByDay", """{"TimeZone":"Nowhere"}""");
        Assert.Equal(HttpStatusCode.BadRequest, nowhere.StatusCode);

        async Task<string[]> DaysAsync(object request)
        {
            using var answer = await AdminServer.CallAsync(admin, "/Services/Audit/AuditEntry/CountByDay", JsonSerializer.Serialize(request));
            var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
            Assert.True(answer.StatusCode == HttpStatusCode.OK, body);
            return [.. JsonNode.Parse(body)!["Days"]!.AsArray().Select(one => $"{((string)one!["Day"]!)[..10]} {one["Entries"]}")];
        }
    }

    /// <summary>
    /// F-002. Saves real changes, reads the stored entries back and compares them with tests/browser/data/audit-entries.json, which the
    /// component that shows a change is tested with. LOZEMA_WRITE_SAMPLES=1 writes that file again. A product gives numbers, a day and
    /// a category by its name; the values that no record has yet, such as a moment, come from a table that only this test has.
    /// </summary>
    [Fact]
    public async Task An_entry_is_found_by_a_value_before_or_after()
    {
        await server.Database.ReadAsync<int>("""
            INSERT INTO "AuditEntries" ("Username", "Action", "RecordType", "RecordId", "RecordName", "Changes") VALUES
            ('test-values', 'Update', 'Test.Values', '1', 'one', '[{"Field":"Name","Type":"text","Old":"عباءة كحلية","New":"عباءة سوداء"},{"Field":"Price","Type":"number","Old":149.5,"New":99}]'),
            ('test-values', 'Update', 'Test.Values', '2', 'two', '[{"Field":"Role","Type":"text","New":"7","NewText":"100% Supervisor"},{"Field":"Password","Type":"secret"}]'),
            ('test-values', 'Delete', 'Test.Values', '3', 'three', '[]')
            """);
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        Assert.Equal("1", await FoundAsync("كحليه"));
        Assert.Equal("1", await FoundAsync("سوداء"));
        Assert.Equal("1", await FoundAsync("١٤٩٫٥"));
        // Every word counts, also when one is the record and the other a value.
        Assert.Equal("1", await FoundAsync("سوداء one"));
        Assert.Equal("", await FoundAsync("سوداء two"));
        Assert.Equal("2", await FoundAsync("supervisor"));
        Assert.Equal("2", await FoundAsync("100%"));
        // Names of fields and types are not values.
        Assert.Equal("", await FoundAsync("secret"));
        Assert.Equal("3", await FoundAsync("three"));

        async Task<string> FoundAsync(string text) => string.Join(',',
            (await ListAsync(admin, new { ContainsText = text, EqualityFilter = new { RecordType = "Test.Values" } })).Select(e => e.GetProperty("RecordId").GetString()));
    }

    [Fact]
    public async Task Stored_entries_are_the_sample_that_the_component_is_tested_with()
    {
        await server.Database.ReadAsync<int>("""
            CREATE TABLE "TestGoods" ("GoodsId" int GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, "Name" text NOT NULL, "Note" text, "Price" numeric(12,2), "Stock" int,
                "ShippedOn" date, "CheckedAt" timestamptz, "Listed" boolean)
            """);
        var goods = Goods(null, new() { Name = "كرسي شبكي (2026)", Price = 1120m, Stock = 250, ShippedOn = new(2026, 12, 22), CheckedAt = new(2026, 12, 22, 21, 30, 0, DateTimeKind.Utc), Listed = false });
        Goods(goods, new() { Name = "Mesh Chair (كبير)", Note = "15% خصم", Price = 1090.5m, Stock = -1250, ShippedOn = new(2027, 1, 3), CheckedAt = new(2026, 12, 24, 9, 0, 0, DateTimeKind.Utc), Listed = true });
        Goods(goods, new() { Name = "10 × 20 سم", Note = "+966 11 234 5678", Price = 0m, Stock = null, ShippedOn = null, CheckedAt = null, Listed = null });
        Goods(goods, new() { Name = "FU-1007/B", Note = "", Price = null, Stock = 0, ShippedOn = new(2026, 12, 22), Listed = false });

        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await SaveAsync(admin, "User/Create", new { Entity = new { Username = "test-sample", DisplayName = "منى", AdminServer.Password } });
        await SaveAsync(admin, "User/Update", new { EntityId = person, Entity = new { DisplayName = "Mona Example", Email = "mona@example.com" } });
        await SaveAsync(admin, "User/Update", new { EntityId = person, Entity = new { DisplayName = "منى Example (2)", Email = (string?)null, IsActive = 0, Password = "Sample-Pass-5512" } });
        var role = await SaveAsync(admin, "Role/Create", new { Entity = new { RoleKey = "sample", RoleName = "محرر" } });
        await SaveAsync(admin, "UserRole/Update", new { UserId = person, Roles = new[] { role } });
        await SaveAsync(admin, "UserRole/Update", new { UserId = person, Roles = Array.Empty<int>() });

        // Their numbers differ from run to run, so the sample has the names only.
        var chairs = await SaveAsync(admin, "Category/Create", new { Entity = new { ArabicName = "كراسي العيّنة" } }, "Sales");
        var tables = await SaveAsync(admin, "Category/Create", new { Entity = new { ArabicName = "طاولات (Tables)" } }, "Sales");
        var product = await SaveAsync(admin, "Product/Create", new { Entity = new { Code = "SA-1007", ArabicName = "كرسي مكتب 120 × 60", CategoryId = chairs, Price = 1120, AvailableSince = "2026-12-22" } }, "Sales");
        await SaveAsync(admin, "Stock/Receive", new { RequestId = Guid.NewGuid(), ProductId = product, WarehouseId = 1, Quantity = 1250 }, "Inventory");
        await SaveAsync(admin, "Product/Update", new { EntityId = product, Entity = new { EnglishName = "Desk (120 × 60)", CategoryId = tables, Price = 1090.5, Cost = 640, TaxRate = 0, LowStockLimit = 10, AvailableSince = "2027-01-03", Note = "خصم 15% حتى 03/01/2027", Version = 1 } }, "Sales");
        await SaveAsync(admin, "Product/Update", new { EntityId = product, Entity = new { Code = "SA-2008", EnglishName = (string?)null, Status = "active", Cost = (decimal?)null, LowStockLimit = (int?)null, AvailableSince = (string?)null, Note = "", Version = 2 } }, "Sales");
        await SaveAsync(admin, "Product/Delete", new { ProductIds = (int[])[product] }, "Sales");

        var stored = JsonNode.Parse((await server.Database.ReadAsync<string>($"""
            SELECT jsonb_agg(jsonb_build_object('Action', "Action", 'RecordType', "RecordType", 'RecordName', "RecordName", 'Changes', "Changes") ORDER BY "AuditEntryId")::text
            FROM "AuditEntries" WHERE ("RecordType", "RecordId") IN (('Test.TestGoods', '{goods}'), ('Administration.User', '{person}'), ('Administration.Role', '{role}'), ('Sales.Product', '{product}'))
            """))!)!;
        Assert.Equal(15, stored.AsArray().Count);
        string[] sides = ["Old", "New"];
        foreach (var change in stored.AsArray().SelectMany(entry => entry!["Changes"]!.AsArray()).Where(change => (string?)change!["Field"] == "CategoryId"))
        {
            var known = new Dictionary<int, int> { [chairs] = 1, [tables] = 2 };
            foreach (var side in sides.Where(side => change![side] is not null))
                change![side] = known[(int)change[side]!];
        }
        var path = Path.Combine(AppContext.BaseDirectory, "audit-entries.json");
        if (Environment.GetEnvironmentVariable("LOZEMA_WRITE_SAMPLES") == "1")
        {
            path = Path.Combine(Repository(), "tests", "browser", "data", "audit-entries.json");
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            await File.WriteAllTextAsync(path, stored.ToJsonString(Readable) + "\n", TestContext.Current.CancellationToken);
        }
        var sample = JsonNode.Parse(await File.ReadAllTextAsync(path, TestContext.Current.CancellationToken))!;
        Assert.True(JsonNode.DeepEquals(sample, stored), stored.ToJsonString(Readable));
    }

    private static readonly JsonSerializerOptions Readable = new() { WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private static string Repository()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(folder.FullName, "Lozema.slnx")))
            folder = folder.Parent!;
        return folder.FullName;
    }

    private int Goods(int? id, TestGoodsRow row)
    {
        row.GoodsId = id;
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        var handler = ActivatorUtilities.CreateInstance<SaveRequestHandler<TestGoodsRow>>(server.Services);
        var answer = handler.Process(work, new SaveRequest<TestGoodsRow> { EntityId = id, Entity = row }, id is null ? SaveRequestType.Create : SaveRequestType.Update);
        work.Commit();
        return Convert.ToInt32(answer.EntityId, System.Globalization.CultureInfo.InvariantCulture);
    }

    private static string Line(FieldChange change) => change.Type == FieldChange.Secret
        ? change.Old is null && change.New is null ? $"{change.Field}: secret" : "a secret has values"
        : $"{change.Field}: {change.Old} > {change.New}".Replace(":  >", ": >", StringComparison.Ordinal).TrimEnd();

    private List<AuditEntryRow> Entries(string type, int id)
    {
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<AuditEntryRow>();
        var fields = AuditEntryRow.Fields;
        return connection.List<AuditEntryRow>(q => q.SelectTableFields().Where(fields.RecordType == type & fields.RecordId == $"{id}").OrderBy(fields.AuditEntryId));
    }

    private async Task<string[]> StoredSecretsAsync(int person) =>
        (await server.Database.ReadAsync<string>($"""SELECT "PasswordHash" || ' ' || "PasswordSalt" FROM "Users" WHERE "UserId" = {person}"""))!.Split(' ');

    private static async Task<int> SaveAsync(HttpClient browser, string service, object request, string module = "Administration")
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/{module}/{service}", JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
        return JsonDocument.Parse(body).RootElement.TryGetProperty("EntityId", out var id) ? id.GetInt32() : 0;
    }

    private static async Task<List<JsonElement>> ListAsync(HttpClient browser, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Audit/AuditEntry/List", JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.OK, body);
        return [.. JsonDocument.Parse(body).RootElement.GetProperty("Entities").EnumerateArray()];
    }

    private static byte[] FromBase32(string text)
    {
        var bits = string.Concat(text.Select(c => Convert.ToString("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(c, StringComparison.Ordinal), 2).PadLeft(5, '0')));
        return [.. bits.Chunk(8).Where(b => b.Length == 8).Select(b => Convert.ToByte(new string(b), 2))];
    }

    [GeneratedRegex("password|secret|hash|salt|token|recovery", RegexOptions.IgnoreCase)]
    private static partial Regex SoundsSecret();
}

/// <summary>Numbers, dates and empty values, which people and roles do not have. Only for the test above.</summary>
[ConnectionKey("Default"), Module("Test"), TableName("TestGoods"), DataAuditLog, ReadPermission("*"), ModifyPermission("*")]
public sealed class TestGoodsRow : Row<TestGoodsRow.RowFields>, IIdRow, INameRow
{
    [Identity, IdProperty]
    public int? GoodsId { get => fields.GoodsId[this]; set => fields.GoodsId[this] = value; }
    [NotNull, NameProperty]
    public string? Name { get => fields.Name[this]; set => fields.Name[this] = value; }
    public string? Note { get => fields.Note[this]; set => fields.Note[this] = value; }
    [Scale(2)]
    public decimal? Price { get => fields.Price[this]; set => fields.Price[this] = value; }
    public int? Stock { get => fields.Stock[this]; set => fields.Stock[this] = value; }
    public DateTime? ShippedOn { get => fields.ShippedOn[this]; set => fields.ShippedOn[this] = value; }
    [DateTimeKind(DateTimeKind.Utc)]
    public DateTime? CheckedAt { get => fields.CheckedAt[this]; set => fields.CheckedAt[this] = value; }
    public bool? Listed { get => fields.Listed[this]; set => fields.Listed[this] = value; }

#pragma warning disable CA1051 // The framework fills the public fields of rows.
    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field GoodsId = null!;
        public StringField Name = null!;
        public StringField Note = null!;
        public DecimalField Price = null!;
        public Int32Field Stock = null!;
        public DateTimeField ShippedOn = null!;
        public DateTimeField CheckedAt = null!;
        public BooleanField Listed = null!;
    }
}
