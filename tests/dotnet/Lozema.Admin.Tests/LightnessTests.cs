using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.Json;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Microsoft.Extensions.DependencyInjection;
using Serenity;
using Serenity.Abstractions;
using Serenity.Data;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>How little a page asks of the database, and that no list asks for everything or for ever. Nothing runs beside it, because it counts every question.</summary>
[Collection(nameof(MeasuresTime))]
public sealed class LightnessTests(AdminServer server)
{
    /// <summary>What every page needs beside its own records: the session with its rules and preferences, once.</summary>
    [Fact]
    public async Task A_request_reads_the_session_the_rules_and_the_preferences_in_one_question()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var page = new Uri("/orders", UriKind.Relative);
        await admin.GetStringAsync(page, TestContext.Current.CancellationToken);
        var asked = new ConcurrentQueue<string>();
        using var listener = new ActivityListener
        {
            ShouldListenTo = source => source.Name == "Npgsql",
            Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllData,
            ActivityStopped = one => asked.Enqueue($"{one.GetTagItem("db.statement") ?? one.GetTagItem("db.query.text")}"),
        };
        ActivitySource.AddActivityListener(listener);
        await admin.GetStringAsync(page, TestContext.Current.CancellationToken);
        Assert.Single(asked, sql => sql.Contains("\"Sessions\"", StringComparison.Ordinal));
        Assert.Single(asked, sql => sql.Contains("\"Preferences\"", StringComparison.Ordinal));
        Assert.True(asked.Count <= 6, string.Join("\n---\n", asked));
    }

    /// <summary>A server that nobody uses asks almost nothing: one look at the modules is one short question while nothing changes.</summary>
    [Fact]
    public async Task Background_work_reads_again_only_what_changed()
    {
        var pump = server.Services.GetRequiredService<Modules.Hosting.ModuleEventPump>();
        await pump.FollowAsync(TestContext.Current.CancellationToken);
        await pump.FollowAsync(TestContext.Current.CancellationToken);
        Assert.False(await pump.FollowAsync(TestContext.Current.CancellationToken));
        await server.Database.ReadAsync<int>("""INSERT INTO "ModulePackages" ("ModuleId", "Version", "Checksum", "Content", "AddedDate") VALUES ('test.look', '1.0.0', 'x', '', now())""");
        try
        {
            Assert.True(await pump.FollowAsync(TestContext.Current.CancellationToken));
            Assert.False(await pump.FollowAsync(TestContext.Current.CancellationToken));
        }
        finally
        {
            await server.Database.ReadAsync<int>("""DELETE FROM "ModulePackages" WHERE "ModuleId" = 'test.look'""");
        }
        await server.Database.ReadAsync<int>("""INSERT INTO "ModuleEvents" ("ModuleId", "CompanyId", "Name", "Time", "Data") VALUES ('test.look', 1, 'old', now() - interval '400 days', '{}')""");
        await pump.ForgetOldAsync(TestContext.Current.CancellationToken);
        Assert.Equal(0, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "ModuleEvents" WHERE "ModuleId" = 'test.look'"""));
    }

    [Fact]
    public async Task A_list_gives_a_thousand_rows_at_most_and_says_how_many_there_are()
    {
        await server.Database.ReadAsync<int>("""
            INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId") SELECT 'كثير جدا', now(), 'new', 'cash', 1, now(), 0 FROM generate_series(1, 1005)
            """);
        try
        {
            using var admin = await server.SignedInAsync(AdminServer.Administrator);
            foreach (var take in new[] { 0, 5000 })
            {
                using var answer = await AdminServer.CallAsync(admin, "/Services/Sales/Order/List", JsonSerializer.Serialize(new { ContainsText = "كثير جدا", Take = take }));
                var list = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
                Assert.Equal((1000, 1005), (list.List("Entities").Count, list.Number("TotalCount")));
            }
            // A file holds the whole list, up to its own limit.
            using var file = await AdminServer.CallAsync(admin, "/Services/Sales/Order/Export", JsonSerializer.Serialize(new { Format = "csv", TimeZone = "UTC", ContainsText = "كثير جدا" }));
            Assert.Equal(1006, (await file.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Trim().Split('\n').Length);
        }
        finally
        {
            await server.Database.ReadAsync<int>("""DELETE FROM "Orders" WHERE "CustomerName" = 'كثير جدا'""");
        }
    }

    [Fact]
    public async Task A_list_that_takes_too_long_is_stopped_with_a_word()
    {
        await using var other = new Npgsql.NpgsqlConnection(server.Database.ConnectionString);
        await other.OpenAsync(TestContext.Current.CancellationToken);
        await using var held = await other.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await using (var command = new Npgsql.NpgsqlCommand("""LOCK TABLE "Categories" IN ACCESS EXCLUSIVE MODE""", other, held))
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<CategoryRow>();
        var list = new Impatient(new DefaultRequestContext(server.Services.GetRequiredService<IBehaviorProvider>(), server.Services.GetRequiredService<ITwoLevelCache>(), server.Services.GetRequiredService<ITextLocalizer>(), new Everything(), server.Services.GetRequiredService<IUserAccessor>()));
        var error = await Assert.ThrowsAsync<ValidationError>(() => list.ListAsync(connection, new ListRequest(), TestContext.Current.CancellationToken));
        Assert.Equal("TooSlow", error.ErrorCode);
        // The connection is still good.
        await held.RollbackAsync(TestContext.Current.CancellationToken);
        await list.ListAsync(connection, new ListRequest(), TestContext.Current.CancellationToken);
    }

    private sealed class Everything : IPermissionService
    {
        public bool HasPermission(string permission) => true;
    }

    private sealed class Impatient(IRequestContext context) : SearchListHandler<CategoryRow>(context)
    {
        protected override TimeSpan LongestWait => TimeSpan.FromMilliseconds(300);
    }
}
