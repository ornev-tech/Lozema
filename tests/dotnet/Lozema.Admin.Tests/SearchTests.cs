using System.Text.Json;
using Lozema.Admin.Administration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The database runs the test list of the browser, src/Lozema.Core/text/cases.json (rule AR-24).</summary>
public sealed class SearchTests(AdminServer server)
{
    private static readonly JsonElement Cases = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "cases.json"))).RootElement;

    [Fact]
    public async Task The_searching_copy_equals_the_one_of_the_browser()
    {
        foreach (var pair in Cases.GetProperty("normalize").EnumerateArray())
            Assert.Equal(pair[1].GetString(), await PlainAsync(pair[0].GetString()!));
        foreach (var pair in Cases.GetProperty("equal").EnumerateArray())
            Assert.Equal(await PlainAsync(pair[0].GetString()!), await PlainAsync(pair[1].GetString()!));
        foreach (var pair in Cases.GetProperty("different").EnumerateArray())
            Assert.NotEqual(await PlainAsync(pair[0].GetString()!), await PlainAsync(pair[1].GetString()!));
    }

    [Fact]
    public async Task Names_are_in_Arabic_order()
    {
        var expected = Cases.GetProperty("sorted").EnumerateArray().Select(x => x.GetString()!).ToArray();
        await using var connection = new NpgsqlConnection(server.Database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand("""
            CREATE TEMP TABLE names (LIKE "Users" INCLUDING DEFAULTS INCLUDING GENERATED);
            ALTER TABLE names ALTER COLUMN "UserId" DROP NOT NULL, ALTER COLUMN "Username" DROP NOT NULL, ALTER COLUMN "NormalizedUsername" DROP NOT NULL,
                ALTER COLUMN "Source" DROP NOT NULL, ALTER COLUMN "PasswordHash" DROP NOT NULL, ALTER COLUMN "PasswordSalt" DROP NOT NULL,
                ALTER COLUMN "IsActive" DROP NOT NULL, ALTER COLUMN "InsertDate" DROP NOT NULL, ALTER COLUMN "InsertUserId" DROP NOT NULL;
            INSERT INTO names ("DisplayName") SELECT unnest(@names);
            SELECT array_agg("DisplayName"::text ORDER BY "DisplayName") FROM names;
            """, connection);
        command.Parameters.AddWithValue("names", expected.Reverse().ToArray());
        Assert.Equal(expected, await command.ExecuteScalarAsync(TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("احمد", true)]
    [InlineData("مدرسه أحمد", true)]
    [InlineData("مُدرسة", true)]
    [InlineData("٧٧ أحمد", true)]
    [InlineData("SEARCH-77", true)]
    [InlineData("أحمد بدر", false)]
    [InlineData("%", false)]
    [InlineData("search_77", false)]
    [InlineData(@"\", false)]
    public async Task The_search_box_of_a_list_finds_people(string typed, bool found)
    {
        AddSearched();
        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        using var answer = await AdminServer.CallAsync(browser, "/Services/Administration/User/List", JsonSerializer.Serialize(new { ContainsText = typed }));
        answer.EnsureSuccessStatusCode();
        using var list = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        var names = list.RootElement.GetProperty("Entities").EnumerateArray().Select(x => x.GetProperty("Username").GetString());
        Assert.Equal(found, names.Contains("search-77"));
    }

    [Theory]
    [InlineData("Users", "\"DisplayName\"", "IX_Users_DisplayName_Search")]
    [InlineData("AuditEntries", "lozema_audit_values(\"Changes\")", "IX_AuditEntries_Changes_Search")]
    public async Task The_search_uses_the_index(string table, string text, string index)
    {
        await using var connection = new NpgsqlConnection(server.Database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand($"""
            SET enable_seqscan = off;
            EXPLAIN SELECT * FROM "{table}" WHERE lozema_search_text({text}) LIKE lozema_search_pattern(@word)
            """, connection);
        command.Parameters.AddWithValue("word", "أحمد");
        await using var reader = await command.ExecuteReaderAsync(TestContext.Current.CancellationToken);
        var plan = "";
        while (await reader.ReadAsync(TestContext.Current.CancellationToken))
            plan += reader.GetString(0) + "\n";
        Assert.Contains(index, plan, StringComparison.Ordinal);
    }

    private void AddSearched()
    {
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>();
        if (connection.Exists<UserRow>(UserRow.Fields.Username == "search-77"))
            return;
        server.AddPerson("search-77");
        new SqlUpdate(UserRow.Fields.TableName).Set(UserRow.Fields.DisplayName, "أَحمد المدرسة").Where(UserRow.Fields.Username == "search-77").Execute(connection);
    }

    private Task<string?> PlainAsync(string text) =>
        server.Database.ReadAsync<string>($"SELECT lozema_search_text('{text.Replace("'", "''", StringComparison.Ordinal)}')");
}
