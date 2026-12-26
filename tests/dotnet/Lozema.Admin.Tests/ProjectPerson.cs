using System.Net;
using System.Text.Json;
using Lozema.Admin.Tasks;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>A signed-in person of the task tests, who calls the services as the pages do.</summary>
internal sealed class ProjectPerson(HttpClient browser, int userId, AdminServer server) : IDisposable
{
    private static int last;
    private static readonly string[] byPosition = ["Position"];

    /// <summary>What an ordinary employee has.</summary>
    public static readonly string[] Employee =
        [TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditProject, TaskPermissions.EditTeam, TaskPermissions.Assign, TaskPermissions.Archive, TaskPermissions.Restore, TaskPermissions.Projects];

    public int UserId => userId;

    public static async Task<ProjectPerson> NewAsync(AdminServer server, params string[] rights)
    {
        var name = $"test-project-{Interlocked.Increment(ref last)}";
        var browser = await server.WithRightsAsync(name, rights);
        return new(browser, await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{name}'"""), server);
    }

    public static async Task<ProjectPerson> AdministratorAsync(AdminServer server) =>
        new(await server.SignedInAsync(AdminServer.Administrator), await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'"""), server);

    public static string Unique(string word) => $"{word} {Interlocked.Increment(ref last)}x{Guid.NewGuid():N}"[..(word.Length + 14)];

    public Task<HttpResponseMessage> SendAsync(string service, object request) => AdminServer.CallAsync(browser, $"/Services/Tasks/{service}", JsonSerializer.Serialize(request));

    public async Task<JsonElement> OkAsync(string service, object request)
    {
        using var answer = await SendAsync(service, request);
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement;
    }

    public async Task<string?> RefusedAsync(string service, object request)
    {
        using var answer = await SendAsync(service, request);
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode != HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement.GetProperty("Error").GetProperty("Code").GetString();
    }

    public async Task<int> AddTaskAsync(object entity) => (await OkAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = entity })).Number("TaskId");

    public async Task<JsonElement> TaskAsync(int id) => (await OkAsync("Task/Retrieve", new { TaskId = id })).GetProperty("Entity");

    public async Task ChangeTaskAsync(int id, object entity) => await OkAsync("Task/Update", new { TaskId = id, Version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {id}"""), Entity = entity });

    /// <summary>Those of a project, by their title.</summary>
    public async Task<Dictionary<string, JsonElement>> TasksOfAsync(int projectId) =>
        (await OkAsync("Task/List", new { EqualityFilter = new { ProjectId = projectId }, Sort = byPosition })).Rows().ToDictionary(task => task.Text("Title")!);

    public async Task<int> AddProjectAsync(object entity)
    {
        var values = JsonSerializer.SerializeToNode(entity)!.AsObject();
        values["Code"] ??= NewCode();
        values["Name"] ??= Unique("مشروع");
        return (await OkAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = values })).Number("ProjectId");
    }

    public static string NewCode() => $"Q{Interlocked.Increment(ref last)}";

    public async Task<JsonElement> ProjectAsync(int id) => (await OkAsync("Project/Retrieve", new { ProjectId = id })).GetProperty("Entity");

    public void Dispose() => browser.Dispose();
}

internal static class AnswerParts
{
    public static IReadOnlyList<JsonElement> Rows(this JsonElement answer) => answer.List("Entities");
}
