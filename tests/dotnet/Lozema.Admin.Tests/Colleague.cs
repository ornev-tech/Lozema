using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity;
using Serenity.Abstractions;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>People, tasks and answers for the tests of working together on tasks: comments, files, notices, approvals and rules.</summary>
internal static class Together
{
    private static int last;

    /// <summary>What an ordinary employee has.</summary>
    public static readonly string[] Employee =
    [
        TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditProject, TaskPermissions.EditTeam, TaskPermissions.Assign, TaskPermissions.Archive, TaskPermissions.Restore, TaskPermissions.Delete, TaskPermissions.Projects,
        TaskCommentPermissions.Write,
    ];

    public static string Unique(string word) => $"{word} {Interlocked.Increment(ref last)}x{Guid.NewGuid():N}"[..(word.Length + 14)];

    public static string? Text(this JsonElement from, string name) => from.TryGetProperty(name, out var value) && value.ValueKind != JsonValueKind.Null ? value.ToString() : null;
    public static int Number(this JsonElement from, string name) => from.GetProperty(name).GetInt32();
    public static List<JsonElement> List(this JsonElement from, string name) => [.. from.GetProperty(name).EnumerateArray()];

    public static async Task<Colleague> PersonAsync(this AdminServer server, params string[] rights)
    {
        var name = $"test-together-{Interlocked.Increment(ref last)}";
        var browser = await server.WithRightsAsync(name, rights);
        return new(browser, await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{name}'"""), name, server);
    }

    public static async Task<Colleague> AdministratorAsync(this AdminServer server) =>
        new(await server.SignedInAsync(AdminServer.Administrator), await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'"""), AdminServer.Administrator, server);

    public static Task<int> StatusOfAsync(this AdminServer server, string category) => server.Database.ReadAsync<int>($"""
        SELECT s."StatusId" FROM "TaskStatuses" s JOIN "TaskWorkflows" w USING ("WorkflowId") WHERE w."IsDefault" AND w."CompanyId" = (SELECT min("CompanyId") FROM "Companies") AND s."Category" = '{category}'
        """);

    /// <summary>After a right was changed past the application, which would have forgotten it by itself.</summary>
    public static void ForgetRights(this AdminServer server) => server.Services.GetRequiredService<ITwoLevelCache>().ExpireGroupItems(Administration.UserPermissionRow.Fields.GenerationKey);

    public static async Task RunSqlAsync(this AdminServer server, string sql)
    {
        await using var connection = new Npgsql.NpgsqlConnection(server.Database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new Npgsql.NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }
}

internal sealed class Colleague(HttpClient browser, int userId, string name, AdminServer server) : IDisposable
{
    public int UserId => userId;
    public string Name => name;
    public HttpClient Browser => browser;

    public async Task<JsonElement> OkAsync(string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/{Path(service)}", JsonSerializer.Serialize(request));
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement;
    }

    public async Task<string?> RefusedAsync(string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/{Path(service)}", JsonSerializer.Serialize(request));
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode != HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement.GetProperty("Error").Text("Code");
    }

    private static string Path(string service) => service.Count(sign => sign == '/') == 1 ? "Tasks/" + service : service;

    public async Task<int> AddAsync(object entity) => (await OkAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = entity })).Number("TaskId");

    public Task<JsonElement> ReadAsync(int id) => OkAsync("Task/Retrieve", new { TaskId = id });

    public async Task ChangeAsync(int id, object entity) => await OkAsync("Task/Update", new { TaskId = id, Version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {id}"""), Entity = entity });

    public async Task<int> ProjectAsync(object entity)
    {
        var values = JsonSerializer.SerializeToNode(entity)!.AsObject();
        values["Code"] ??= $"Q{Guid.NewGuid():N}"[..10].ToUpperInvariant();
        values[nameof(Name)] ??= Together.Unique("مشروع");
        return (await OkAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = values })).Number("ProjectId");
    }

    public async Task<JsonElement> SayAsync(int task, string html, object? more = null)
    {
        var comment = more is null ? [] : JsonSerializer.SerializeToNode(more)!.AsObject();
        comment["Html"] = html;
        return (await OkAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = comment })).GetProperty("Comment");
    }

    public async Task<List<JsonElement>> CommentsAsync(int task) => (await OkAsync("Comment/List", new { TaskId = task })).List("Comments");

    /// <summary>Sends a file as the page does. The code of the refusal, or the file.</summary>
    public async Task<(string? Refused, JsonElement File)> SendAsync(int task, string fileName, byte[] content, bool isDraft = false)
    {
        var page = await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative), TestContext.Current.CancellationToken);
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(content);
        // What the browser claims is never believed.
        file.Headers.ContentType = new MediaTypeHeaderValue("text/html");
        form.Add(file, "file", fileName);
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/Services/Tasks/File/Add?taskId={task}&isDraft={isDraft}") { Content = form };
        request.Headers.Add("X-CSRF-TOKEN", AdminServer.TokenIn(page));
        using var answer = await browser.SendAsync(request, TestContext.Current.CancellationToken);
        var root = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
        return answer.StatusCode == HttpStatusCode.OK ? (null, root.GetProperty("File")) : (root.GetProperty("Error").Text("Code"), default);
    }

    public Task<HttpResponseMessage> GetAsync(string path) => browser.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);

    public void Dispose() => browser.Dispose();
}
