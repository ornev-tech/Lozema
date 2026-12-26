using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>Old entries move to the archive and stay readable, no way leads out of it, and the period and the holds only count.</summary>
public sealed class RetentionTests(AdminServer shared)
{
    private const string Everything = """SELECT string_agg(to_jsonb(r)::text, E'\n' ORDER BY "AuditEntryId") FROM "AuditRecords" r""";

    /// <summary>Four entries of one product: from today, 11 months, 13 months and 6 years ago.</summary>
    private const string FourAges = """
        INSERT INTO "AuditEntries" ("Time", "UserId", "Username", "Action", "RecordType", "RecordId", "RecordName", "Changes")
        SELECT now() - age::interval, 1, 'test-admin', 'Update', 'Sales.Product', '77', name, jsonb_build_array(jsonb_build_object('Field', 'Price', 'Type', 'number', 'Old', 1.50, 'New', price))
        FROM (VALUES ('6 years', 'ستة', 6006), ('13 months', 'ثلاثة عشر', 1313), ('11 months', 'أحد عشر', 1111), ('0', 'اليوم', 1)) v (age, name, price)
        """;

    [Fact]
    public async Task Old_entries_move_unchanged_and_are_found_with_the_archive()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var admin = await SignedInAsync(server);
        await database.ReadAsync<int>(FourAges);
        var before = await database.ReadAsync<string>(Everything);
        var archiver = server.Services.GetRequiredService<AuditArchiver>();
        Assert.Equal(2, archiver.Move(TestContext.Current.CancellationToken));
        Assert.Equal(0, archiver.Move(TestContext.Current.CancellationToken));
        Assert.Equal(before, await database.ReadAsync<string>(Everything));
        Assert.Equal(2L, await database.ReadAsync<long>("""SELECT count(*) FROM "AuditArchive" """));

        var product = new { RecordType = "Sales.Product", RecordId = "77" };
        Assert.Equal(["اليوم", "أحد عشر"], await NamesAsync(admin, new { EqualityFilter = product }));
        // As the history of a product asks.
        Assert.Equal(["اليوم", "أحد عشر", "ثلاثة عشر", "ستة"], await NamesAsync(admin, new { EqualityFilter = product, WithArchive = true }));
        Assert.Equal(["ثلاثة عشر", "ستة"], await NamesAsync(admin, new { EqualityFilter = product, WithArchive = true, Skip = 2, Take = 2 }));
        Assert.Equal(["ستة"], await NamesAsync(admin, new { ContainsText = "6006", WithArchive = true }));
        Assert.Equal(["ستة"], await NamesAsync(admin, new { ContainsText = "سته", WithArchive = true }));
        Assert.Empty(await NamesAsync(admin, new { ContainsText = "6006" }));

        var day = DateTime.UtcNow.AddMonths(-13);
        var chart = new { From = day.AddDays(-5).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), To = day.AddDays(5).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), TimeZone = "UTC", EqualityFilter = product };
        Assert.Equal(1, (await CallAsync(admin, "AuditEntry/CountByDay", new { chart.From, chart.To, chart.TimeZone, chart.EqualityFilter, WithArchive = true }))["Days"]!.AsArray().Sum(one => (int)one!["Entries"]!));
        Assert.Equal(0, (await CallAsync(admin, "AuditEntry/CountByDay", chart))["Days"]!.AsArray().Sum(one => (int)one!["Entries"]!));

        foreach (var (withArchive, isThere) in new[] { (true, true), (false, false) })
        {
            using var file = await AdminServer.CallAsync(admin, "/Services/Audit/AuditEntry/Export", JsonSerializer.Serialize(new { Format = "csv", TimeZone = "UTC", EqualityFilter = product, WithArchive = withArchive }));
            Assert.Equal(isThere, (await file.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Contains("6006", StringComparison.Ordinal));
        }
    }

    [Fact]
    public async Task Going_back_over_the_migration_brings_the_archive_back()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        await database.ReadAsync<int>(FourAges);
        const string stored = """SELECT string_agg(to_jsonb(r)::text, E'\n' ORDER BY "AuditEntryId") FROM "AuditEntries" r""";
        var before = await database.ReadAsync<string>(stored);
        Assert.Equal(2, server.Services.GetRequiredService<AuditArchiver>().Move(TestContext.Current.CancellationToken));
        var migrator = server.Services.GetRequiredService<DatabaseMigrator>();
        migrator.Down(202612240000);
        Assert.Equal(before, await database.ReadAsync<string>(stored));
        await Assert.ThrowsAsync<PostgresException>(() => database.ReadAsync<int>("""DELETE FROM "AuditEntries" """));
        migrator.Up();
        Assert.Equal(before, await database.ReadAsync<string>(stored));
    }

    /// <summary>The user of the application on staging may write rows and does not own the tables, so it cannot switch these rules off.</summary>
    [Fact]
    public async Task The_database_keeps_every_entry_also_from_the_user_of_the_application()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        await database.ReadAsync<int>(FourAges);
        await database.ReadAsync<int>("SELECT lozema_archive_audit_entries(1)");
        await database.ReadAsync<int>("""INSERT INTO "AuditHolds" ("Reason", "PlacedByUserId") VALUES ('case', 1)""");
        if (!await database.ReadAsync<bool>("SELECT rolcreaterole OR rolsuper FROM pg_roles WHERE rolname = current_user"))
            Assert.Skip("The test user may not create roles.");
        var role = $"lozema_app_{Guid.NewGuid():N}";
        await using var connection = new NpgsqlConnection(database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await RunAsync($"CREATE ROLE {role}; GRANT USAGE ON SCHEMA public TO {role}; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {role}; GRANT TEMPORARY ON DATABASE \"{connection.Database}\" TO {role}; GRANT {role} TO current_user; SET ROLE {role}");
        try
        {
            string[] refused =
            [
                """DELETE FROM "AuditEntries" """,
                """DELETE FROM "AuditEntries" WHERE "RecordName" = 'ثلاثة عشر'""",
                """UPDATE "AuditEntries" SET "Username" = 'x'""",
                """TRUNCATE "AuditEntries" """,
                """DELETE FROM "AuditArchive" """,
                """UPDATE "AuditArchive" SET "Username" = 'x'""",
                """TRUNCATE "AuditArchive" """,
                """ALTER TABLE "AuditArchive" DISABLE TRIGGER ALL""",
                """DROP TABLE "AuditArchive" """,
                "SET session_replication_role = replica",
                // No entry can be hidden from the search.
                """DELETE FROM "AuditSearch" """,
                """UPDATE "AuditSearch" SET "SearchText" = ''""",
                """TRUNCATE "AuditSearch" """,
                // A young entry stays where the daily search finds it, and nothing invented or changed gets into the archive.
                """INSERT INTO "AuditArchive" SELECT * FROM "AuditEntries" WHERE "RecordName" = 'أحد عشر'""",
                """INSERT INTO "AuditArchive" SELECT 9999, now() - interval '3 years', 1, 'x', 'Update', 'x', 'x', 'x', NULL, NULL, '[]'""",
                """INSERT INTO "AuditArchive" SELECT "AuditEntryId", "Time", "UserId", 'x', "Action", "RecordType", "RecordId", "RecordName", "IPAddress", "RequestId", "Changes" FROM "AuditEntries" WHERE "RecordName" = 'ثلاثة عشر'""",
                // A table of its own under the same name does not count as the archive.
                """CREATE TEMP TABLE "AuditArchive" AS SELECT * FROM "AuditEntries"; DELETE FROM public."AuditEntries" WHERE "RecordName" = 'ثلاثة عشر'""",
                """DELETE FROM "AuditHolds" """,
                """UPDATE "AuditHolds" SET "Reason" = 'other'""",
                """UPDATE "AuditHolds" SET "Reason" = 'other', "ReleasedDate" = now(), "ReleasedByUserId" = 1, "ReleaseReason" = 'x'""",
            ];
            foreach (var sql in refused)
            {
                var error = await Assert.ThrowsAsync<PostgresException>(() => RunAsync(sql));
                Assert.True(error.SqlState == PostgresErrorCodes.InsufficientPrivilege, $"{sql}: {error.MessageText}");
            }

            // What the application itself does works with these rights.
            await RunAsync("""SELECT lozema_archive_audit_entries(10); UPDATE "AuditHolds" SET "ReleasedDate" = now(), "ReleasedByUserId" = 1, "ReleaseReason" = 'closed'""");
            await Assert.ThrowsAsync<PostgresException>(() => RunAsync("""UPDATE "AuditHolds" SET "ReleasedDate" = NULL, "ReleasedByUserId" = NULL, "ReleaseReason" = NULL"""));
        }
        finally
        {
            await RunAsync($"RESET ROLE; DROP OWNED BY {role}; DROP ROLE {role}");
        }
        Assert.Equal((2L, 2L), (await database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordId" = '77'"""), await database.ReadAsync<long>("""SELECT count(*) FROM "AuditArchive" """)));

        // The search text goes with its entry, and is there for every one that stays.
        Assert.Equal(0L, await database.ReadAsync<long>("""
            SELECT count(*) FROM "AuditEntries" e FULL JOIN "AuditSearch" s USING ("AuditEntryId") WHERE s."SearchText" IS DISTINCT FROM lozema_audit_search_text(e."Username", e."RecordName", e."Changes")
            """));

        async Task RunAsync(string sql)
        {
            await using var command = new NpgsqlCommand(sql, connection);
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        }
    }

    /// <summary>The second one starts while the first has moved entries and not ended yet.</summary>
    [Fact]
    public async Task Two_servers_do_not_move_the_same_entries()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        await database.ReadAsync<int>(FourAges);
        await using var first = new NpgsqlConnection(database.ConnectionString);
        await first.OpenAsync(TestContext.Current.CancellationToken);
        await using var transaction = await first.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await using var move = new NpgsqlCommand("SELECT lozema_archive_audit_entries(10)", first, transaction);
        Assert.Equal(2, await move.ExecuteScalarAsync(TestContext.Current.CancellationToken));
        var archiver = server.Services.GetRequiredService<AuditArchiver>();
        Assert.Equal(0, archiver.Move(TestContext.Current.CancellationToken));
        await transaction.RollbackAsync(TestContext.Current.CancellationToken);
        Assert.Equal(2, archiver.Move(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task The_period_and_the_holds_count_and_every_change_is_in_the_log()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var admin = await SignedInAsync(server);
        await database.ReadAsync<int>(FourAges);
        server.Services.GetRequiredService<AuditArchiver>().Move(TestContext.Current.CancellationToken);

        // Five years is the proposal of the owner.
        Assert.Equal("5 years, archived 2, ended 1, held 0", Shown(await CallAsync(admin, "Retention/Read", new { })));
        Assert.Equal("1 years, archived 2, ended 2, held 0", Shown(await CallAsync(admin, "Retention/SetYears", new { Years = 1 })));
        foreach (var years in new[] { 0, 4, 100 })
            await CallAsync(admin, "Retention/SetYears", new { Years = years }, HttpStatusCode.BadRequest);

        // Each hold covers the older entry, both, or none.
        var sixYears = DateTime.UtcNow.AddYears(-6);
        await HoldAsync("0", new { Reason = "other product", RecordType = "Sales.Product", RecordId = "78" });
        await HoldAsync("0", new { Reason = "other type", RecordType = "Sales.Order" });
        await HoldAsync("0", new { Reason = "days", FromTime = sixYears.AddDays(3), ToTime = sixYears.AddDays(9) });
        await HoldAsync("1", new { Reason = "days", FromTime = sixYears.AddDays(-3), ToTime = sixYears.AddDays(3) });
        await HoldAsync("2", new { Reason = "product", RecordType = "Sales.Product", RecordId = "77", UserId = 1 });
        await HoldAsync("2", new { Reason = "everything" });

        await CallAsync(admin, "Retention/PlaceHold", new { Reason = "  " }, HttpStatusCode.BadRequest);
        await CallAsync(admin, "Retention/PlaceHold", new { Reason = "x", RecordId = "77" }, HttpStatusCode.BadRequest);
        await CallAsync(admin, "Retention/PlaceHold", new { Reason = "x", FromTime = sixYears, ToTime = sixYears }, HttpStatusCode.BadRequest);
        await CallAsync(admin, "Retention/PlaceHold", new { Reason = "x", UserId = 9999 }, HttpStatusCode.BadRequest);

        // Nothing was deleted, and every change of the period and of a hold has its entry.
        Assert.Equal(4L, await database.ReadAsync<long>("""SELECT count(*) FROM "AuditRecords" WHERE "RecordId" = '77' AND "RecordType" = 'Sales.Product'"""));
        Assert.Equal("""[{"New": 1, "Old": 5, "Type": "number", "Field": "Years"}]""",
            await database.ReadAsync<string>("""SELECT string_agg("Changes"::text, '|') FROM "AuditEntries" WHERE "RecordType" = 'Audit.AuditRetention' AND "Username" = 'test-admin'"""));
        Assert.Equal("Insert 6, Update 6", await database.ReadAsync<string>("""
            SELECT string_agg(a || ' ' || n, ', ' ORDER BY a) FROM (SELECT "Action" AS a, count(*) AS n FROM "AuditEntries" WHERE "RecordType" = 'Audit.AuditHold' GROUP BY 1) x
            """));
        Assert.Equal(6L, await database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Audit.AuditHold' AND "Changes"::text LIKE '%closed%ReleaseReason%'"""));

        async Task HoldAsync(string held, object request)
        {
            var placed = await CallAsync(admin, "Retention/PlaceHold", request);
            Assert.EndsWith($"held {held}", Shown(placed), StringComparison.Ordinal);
            var hold = placed["Holds"]![0]!;
            Assert.Equal(AdminServer.Administrator, (string?)hold["PlacedBy"]);
            Assert.Null(hold["ReleasedDate"]);
            Assert.EndsWith("held 0", Shown(await CallAsync(admin, "Retention/ReleaseHold", new { Id = (int)hold["Id"]!, Reason = "closed" })), StringComparison.Ordinal);
            await CallAsync(admin, "Retention/ReleaseHold", new { Id = (int)hold["Id"]!, Reason = "again" }, HttpStatusCode.BadRequest);
        }

        static string Shown(JsonNode state) => $"{state["Years"]} years, archived {state["Archived"]}, ended {state["Ended"]}, held {state["Held"]}";
    }

    [Fact]
    public async Task Only_those_with_both_rights_open_it_and_changes_need_the_password_again()
    {
        using var reader = await shared.WithRightsAsync("test-retention-reader", AuditPermissions.Read);
        using var half = await shared.WithRightsAsync("test-retention-half", AuditPermissions.Retention);
        using var keeper = await shared.WithRightsAsync("test-retention-keeper", AuditPermissions.Read, AuditPermissions.Retention);
        foreach (var (browser, may) in new[] { (reader, false), (half, false), (keeper, true) })
        {
            using var page = await browser.GetAsync(new Uri("/audit/retention", UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.Equal(may, page.StatusCode == HttpStatusCode.OK);
            using var answer = await AdminServer.CallAsync(browser, "/Services/Audit/Retention/Read");
            Assert.Equal(may, answer.StatusCode == HttpStatusCode.OK);
            using var placing = await AdminServer.CallAsync(browser, "/Services/Audit/Retention/PlaceHold", """{"Reason":" "}""");
            Assert.NotEqual(HttpStatusCode.OK, placing.StatusCode);
        }
        const string link = "href=\"/audit/retention\"";
        Assert.DoesNotContain(link, await reader.GetStringAsync(new Uri("/audit", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
        Assert.Contains(link, await keeper.GetStringAsync(new Uri("/audit", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);

        await shared.Database.ReadAsync<int>("""
            UPDATE "Sessions" SET "CreatedDate" = now() - interval '1 hour' WHERE "UserId" = (SELECT "UserId" FROM "Users" WHERE "Username" = 'test-retention-keeper')
            """);
        foreach (var (service, request) in new[] { ("SetYears", """{"Years":7}"""), ("PlaceHold", """{"Reason":"x"}"""), ("ReleaseHold", """{"Id":1,"Reason":"x"}""") })
        {
            using var refused = await AdminServer.CallAsync(keeper, $"/Services/Audit/Retention/{service}", request);
            Assert.Contains("RequiresElevation", await refused.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
        }
    }

    private static WebApplicationFactory<Program> Start(TestDatabase database)
    {
        var server = AdminServer.For(database.ConnectionString, migrate: true);
        server.Services.GetRequiredService<FirstAdministrator>().Create(AdminServer.Administrator, AdminServer.Password);
        return server;
    }

    private static async Task<HttpClient> SignedInAsync(WebApplicationFactory<Program> server)
    {
        var browser = server.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        browser.DefaultRequestHeaders.Add("Accept", "text/html");
        using var answer = await AdminServer.SignInAsync(browser, AdminServer.Administrator, AdminServer.Password);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
        return browser;
    }

    private static async Task<JsonNode> CallAsync(HttpClient browser, string service, object request, HttpStatusCode expected = HttpStatusCode.OK)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/Audit/{service}", JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == expected, $"{service}: {body}");
        return JsonNode.Parse(body)!;
    }

    private static async Task<string[]> NamesAsync(HttpClient browser, object request) =>
        [.. (await CallAsync(browser, "AuditEntry/List", request))["Entities"]!.AsArray().Select(one => (string)one!["RecordName"]!)];
}
