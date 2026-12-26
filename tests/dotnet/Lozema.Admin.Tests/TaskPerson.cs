using System.Net;
using System.Text.Json;
using Lozema.Admin.Tasks;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>Somebody who works with tasks through the services, as the pages do.</summary>
internal sealed class TaskPerson(HttpClient browser, int userId, AdminServer server) : IDisposable
{
    private static int last;

    /// <summary>What an ordinary employee has.</summary>
    public static readonly string[] Employee =
        [TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditProject, TaskPermissions.EditTeam, TaskPermissions.Assign, TaskPermissions.Archive, TaskPermissions.Restore, TaskPermissions.Delete, TaskPermissions.Projects];

    public int UserId => userId;

    /// <summary>Somebody new with these rights and the one to see tasks.</summary>
    public static async Task<TaskPerson> WithAsync(AdminServer server, params string[] rights)
    {
        var name = $"test-task-{Interlocked.Increment(ref last)}";
        var browser = await server.WithRightsAsync(name, rights);
        return new(browser, await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{name}'"""), server);
    }

    /// <summary>The same, for the tests of the pages.</summary>
    public static Task<TaskPerson> OfAsync(AdminServer server, params string[] rights) => WithAsync(server, rights);

    public Task<HttpResponseMessage> SendAsync(string service, object request) => AdminServer.CallAsync(browser, $"/Services/Tasks/{service}", JsonSerializer.Serialize(request));

    public async Task<JsonElement> OkAsync(string service, object request)
    {
        using var answer = await SendAsync(service, request);
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement;
    }

    public async Task<JsonElement> ErrorAsync(string service, object request)
    {
        using var answer = await SendAsync(service, request);
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode != HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement.GetProperty("Error");
    }

    public async Task<string?> RefusedAsync(string service, object request) => (await ErrorAsync(service, request)).GetProperty("Code").GetString();

    public async Task<int> AddAsync(object entity) => (await OkAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = entity })).GetProperty("TaskId").GetInt32();

    public Task<JsonElement> ReadAsync(int id) => OkAsync("Task/Retrieve", new { TaskId = id });

    public async Task ChangeAsync(int id, object entity) => await OkAsync("Task/Update", new { TaskId = id, Version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {id}"""), Entity = entity });

    public async Task<int> ProjectAsync(object entity)
    {
        var values = JsonSerializer.SerializeToNode(entity)!.AsObject();
        values["Code"] ??= $"P{Interlocked.Increment(ref last)}";
        values["Name"] ??= $"مشروع {last}";
        return (await OkAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = values })).GetProperty("ProjectId").GetInt32();
    }

    public void Dispose() => browser.Dispose();
}

internal static class TaskServer
{
    /// <summary>The status with this meaning in the standard workflow.</summary>
    public static Task<int> StatusAsync(this AdminServer server, string category) => server.Database.ReadAsync<int>($"""
        SELECT s."StatusId" FROM "TaskStatuses" s JOIN "TaskWorkflows" w USING ("WorkflowId") WHERE w."IsDefault" AND w."CompanyId" = (SELECT min("CompanyId") FROM "Companies") AND s."Category" = '{category}'
        """);

    public static async Task WriteAsync(this AdminServer server, string sql)
    {
        await using var connection = new Npgsql.NpgsqlConnection(server.Database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new Npgsql.NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }
}
