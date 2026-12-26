using System.IO.Compression;
using System.Net;
using System.Text;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>TM-09.2: files of tasks and comments, who opens them, and what they may be.</summary>
public sealed class TaskFileTests(AdminServer server)
{
    /// <summary>One white point.</summary>
    private static readonly byte[] Png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");
    private static readonly byte[] Pdf = Encoding.ASCII.GetBytes("%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

    private static readonly string[] SentAndRemoved = ["fileRemoved", "fileAdded"], OneTooMany = ["TooManyFiles"], OnlyPdf = ["pdf"], PdfAndText = ["pdf", "text"], NotAKind = ["program"];

    [Fact]
    public async Task A_file_is_sent_opened_and_removed()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var stranger = await server.PersonAsync(Employee);
        using var admin = await server.AdministratorAsync();
        using var visitor = server.Browser();
        var task = await mona.AddAsync(new { Title = "مرفقات", AssigneeId = omar.UserId, Visibility = "people" });
        var (_, file) = await mona.SendAsync(task, "C:\\folder\\صورة \u202Eالمنتج.png", Png);
        Assert.Equal(("صورة المنتج.png", "image/png", "1", "True"), (file.Text("Name"), file.Text("ContentType"), file.Text("Width"), file.Text("CanShow")));
        var id = file.Number("FileId");

        using (var saved = await omar.GetAsync($"/tasks/files/{id}"))
        {
            Assert.Equal(Png, await saved.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
            Assert.Equal("attachment", saved.Content.Headers.ContentDisposition!.DispositionType);
            Assert.Equal("nosniff", saved.Headers.GetValues("X-Content-Type-Options").Single());
            Assert.Contains("default-src 'none'", saved.Headers.GetValues("Content-Security-Policy").Single(), StringComparison.Ordinal);
            Assert.True(saved.Headers.CacheControl!.NoStore);
        }
        using (var shown = await omar.GetAsync($"/tasks/files/{id}/view"))
            Assert.Equal("inline", shown.Content.Headers.ContentDisposition!.DispositionType);
        using (var closed = await stranger.GetAsync($"/tasks/files/{id}"))
            Assert.Equal(HttpStatusCode.NotFound, closed.StatusCode);
        using (var closed = await visitor.GetAsync(new Uri($"/tasks/files/{id}", UriKind.Relative), TestContext.Current.CancellationToken))
            Assert.NotEqual(HttpStatusCode.OK, closed.StatusCode);
        Assert.Equal("EntityNotFound", await stranger.RefusedAsync("File/List", new { TaskId = task }));
        Assert.Equal("EntityNotFound", await stranger.RefusedAsync("File/Remove", new { FileId = id }));

        // Whoever loses the task loses the file at the next request, and so does everybody when it becomes private.
        await mona.ChangeAsync(task, new { AssigneeId = (int?)null });
        using (var closed = await omar.GetAsync($"/tasks/files/{id}/view"))
            Assert.Equal(HttpStatusCode.NotFound, closed.StatusCode);
        using (var open = await admin.GetAsync($"/tasks/files/{id}"))
            Assert.Equal(HttpStatusCode.OK, open.StatusCode);
        await mona.ChangeAsync(task, new { Visibility = "private" });
        using (var closed = await admin.GetAsync($"/tasks/files/{id}"))
            Assert.Equal(HttpStatusCode.NotFound, closed.StatusCode);

        await mona.OkAsync("File/Remove", new { FileId = id });
        using (var gone = await mona.GetAsync($"/tasks/files/{id}"))
            Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "TaskFileContents" WHERE "FileId" = {id}"""));
        Assert.Empty((await mona.OkAsync("File/List", new { TaskId = task })).List("Files"));
        var old = Assert.Single((await mona.OkAsync("File/List", new { TaskId = task, WithRemoved = true })).List("Files"));
        Assert.Equal((mona.Name, "False"), (old.Text("RemoverName"), old.Text("MayRemove")));
        Assert.Equal(SentAndRemoved, (await mona.OkAsync("Task/History", new { TaskId = task })).List("Events").Select(one => one.Text("Kind")).Where(kind => kind!.StartsWith("file", StringComparison.Ordinal)));
    }

    [Fact]
    public async Task Work_in_one_project_opens_nothing_in_another()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var admin = await server.AdministratorAsync();
        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new[] { new { omar.UserId } } } })).GetProperty("Entity").Number("TeamId");
        // Omar manages one project through his team. The task of the other one he only sees.
        await mona.ProjectAsync(new { Visibility = "team", Teams = new[] { new { TeamId = team, Role = "manager" } } });
        var project = await mona.ProjectAsync(new { Visibility = "company" });
        var task = await mona.AddAsync(new { Title = "ليست له", ProjectId = project });
        var comment = (await mona.SayAsync(task, "<p>كلام</p>")).Number("CommentId");
        var file = (await mona.SendAsync(task, "a.pdf", Pdf)).File.Number("FileId");

        Assert.Equal("False", Assert.Single(await omar.CommentsAsync(task)).Text("MayRemove"));
        Assert.Equal("False", (await omar.OkAsync("Comment/List", new { TaskId = task })).Text("MayPin"));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Comment/Pin", new { CommentId = comment, Pin = true }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Comment/Remove", new { CommentId = comment }));
        Assert.Equal("False", Assert.Single((await omar.OkAsync("File/List", new { TaskId = task })).List("Files")).Text("MayRemove"));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("File/Remove", new { FileId = file }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Approvals/Approval/Ask", new { RequestId = Guid.NewGuid(), Subject = "task", SubjectId = task, UserIds = new[] { mona.UserId }, InOrder = false }));
    }

    [Fact]
    public void A_file_is_what_it_holds_and_not_what_it_is_called()
    {
        Assert.Equal("image/png", KnownFile.Read("a.PNG", Png)!.ContentType);
        Assert.Equal("application/pdf", KnownFile.Read("a.pdf", Pdf)!.ContentType);
        Assert.Equal(FileKind.Office, KnownFile.Read("a.docx", Zip("[Content_Types].xml", "word/document.xml"))!.Kind);
        Assert.Equal(FileKind.Archive, KnownFile.Read("a.zip", Zip("x.txt"))!.Kind);
        // A page is only its source, whatever its name says about words.
        Assert.StartsWith("text/plain", KnownFile.Read("a.txt", "<script>alert(1)</script>"u8.ToArray())!.ContentType, StringComparison.Ordinal);
        Assert.NotNull(KnownFile.Read("قائمة.csv", Encoding.UTF8.GetBytes("الاسم,الكمية\nكرسي,5")));

        foreach (var (name, content) in new (string, byte[])[]
        {
            ("a.html", "<script>alert(1)</script>"u8.ToArray()), ("a.svg", "<svg onload='x()'/>"u8.ToArray()), ("a.png", "<svg/>"u8.ToArray()), ("a.pdf", Png), ("a.exe", Png), ("a", Png),
            ("a.png", Png[..40]), ("a.pdf", Pdf[..20]), ("a.exe", "MZ\0\0"u8.ToArray()), ("a.txt", "MZ\0\0"u8.ToArray()), ("a.docx", Zip("word/document.xml")), ("a.docx", Zip("[Content_Types].xml", "xl/workbook.xml")),
            ("a.docx", Zip("[Content_Types].xml", "word/document.xml", "word/vbaProject.bin")), ("a.docm", Zip("[Content_Types].xml", "word/document.xml")), ("a.zip", "PK\x03\x04 broken"u8.ToArray()), ("a.mp4", "ftyp"u8.ToArray()),
        })
            Assert.True(KnownFile.Read(name, content) is null, name);
    }

    [Fact]
    public async Task Everything_but_a_picture_needs_the_scanner()
    {
        using var mona = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "فحص" });
        Assert.Equal("Virus", (await mona.SendAsync(task, "a.txt", Encoding.ASCII.GetBytes($"x {TestScanner.Virus} x"))).Refused);
        // Longer than one part of the conversation, with the virus at the end.
        Assert.Equal("Virus", (await mona.SendAsync(task, "a.txt", Encoding.ASCII.GetBytes(new string('x', 200_000) + TestScanner.Virus))).Refused);
        Assert.Equal("ScannerSilent", (await mona.SendAsync(task, "a.txt", Encoding.ASCII.GetBytes(TestScanner.Broken))).Refused);
        Assert.Null((await mona.SendAsync(task, "a.txt", "x"u8.ToArray())).Refused);

        foreach (var (address, code) in new[] { ("", "NoScanner"), ("127.0.0.1:1", "ScannerSilent") })
        {
            await using var other = AdminServer.For(server.Database.ConnectionString, migrate: false, new Dictionary<string, string?> { ["Files:Scanner"] = address });
            var files = other.Services.GetRequiredService<TaskFiles>();
            using var connection = other.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
            using var work = new UnitOfWork(connection);
            var actor = other.Services.GetRequiredService<TaskActors>().Of(connection, mona.UserId);
            Assert.Equal(code, Assert.Throws<Serenity.Services.ValidationError>(() => files.Add(work, actor, task, "a.pdf", Pdf, isDraft: false)).ErrorCode);
            Assert.Equal("image/png", files.Add(work, actor, task, "a.png", Png, isDraft: false).ContentType);
        }
        Assert.Single((await mona.OkAsync("File/List", new { TaskId = task })).List("Files"));
    }

    [Fact]
    public async Task The_limits_are_settings_and_need_the_right_for_them()
    {
        // The limits hold for everybody on the server, so this test has one of its own.
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var admin = await own.AdministratorAsync();
        using var mona = await own.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "حدود" });
        Assert.Equal("AccessDenied", await mona.RefusedAsync("File/SetLimits", new { LargestMegabytes = 1, MostFiles = 1, Kinds = OnlyPdf }));
        foreach (var wrong in new object[] { new { LargestMegabytes = 51, MostFiles = 1, Kinds = OnlyPdf }, new { LargestMegabytes = 1, MostFiles = 0, Kinds = OnlyPdf }, new { LargestMegabytes = 1, MostFiles = 1, Kinds = NotAKind }, new { LargestMegabytes = 1, MostFiles = 1 } })
            Assert.Equal("WrongLimits", await admin.RefusedAsync("File/SetLimits", wrong));
        await admin.OkAsync("File/SetLimits", new { LargestMegabytes = 1, MostFiles = 2, Kinds = PdfAndText });
        Assert.Equal("WrongKind", (await mona.SendAsync(task, "a.png", Png)).Refused);
        Assert.Equal("FileTooLarge", (await mona.SendAsync(task, "a.txt", new byte[1_048_577])).Refused);
        Assert.Equal("FileEmpty", (await mona.SendAsync(task, "a.txt", [])).Refused);
        // Three at the same moment, and two places.
        var three = await Task.WhenAll(Enumerable.Range(1, 3).Select(n => mona.SendAsync(task, $"{n}.pdf", Pdf)));
        Assert.Equal(OneTooMany, three.Select(one => one.Refused).OfType<string>());
        Assert.Contains("LargestFile", await own.Database.ReadAsync<string>("""SELECT string_agg("Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = 'Settings.Company'"""), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_file_of_a_comment_is_closed_until_it_is_said_and_as_closed_as_the_note()
    {
        using var mona = await server.PersonAsync([.. Employee, TaskCommentPermissions.Internal]);
        using var omar = await server.PersonAsync(Employee);
        using var sara = await server.PersonAsync(TaskPermissions.View, TaskCommentPermissions.Internal);
        var task = await mona.AddAsync(new { Title = "ملاحظات", Visibility = "company" });
        var draft = (await mona.SendAsync(task, "سري.pdf", Pdf, isDraft: true)).File.Number("FileId");
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.OK), (await StatusAsync(sara, draft), await StatusAsync(mona, draft)));
        Assert.Empty((await mona.OkAsync("File/List", new { TaskId = task })).List("Files"));
        // Nobody puts the draft of somebody else to a comment.
        Assert.Equal("NoSuchFile", await omar.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>", FileIds = new[] { draft } } }));

        // A comment can be a file alone.
        var note = await mona.SayAsync(task, "", new { IsInternal = true, FileIds = new[] { draft } });
        Assert.Equal("سري.pdf", Assert.Single(note.List("Files")).Text("Name"));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.NotFound), (await StatusAsync(sara, draft), await StatusAsync(omar, draft)));
        Assert.Empty((await omar.OkAsync("File/List", new { TaskId = task, WithRemoved = true })).List("Files"));
        Assert.DoesNotContain("file", (await omar.OkAsync("Task/History", new { TaskId = task })).GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("سري", await server.Database.ReadAsync<string>($"""SELECT string_agg("Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = '{TaskRow.Fields.RowIdentifier}' AND "RecordId" = '{task}'"""), StringComparison.Ordinal);

        await mona.OkAsync("Comment/Remove", new { CommentId = note.Number("CommentId") });
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(mona, draft));

        async Task<HttpStatusCode> StatusAsync(Colleague person, int file)
        {
            using var answer = await person.GetAsync($"/tasks/files/{file}");
            return answer.StatusCode;
        }
    }

    private static byte[] Zip(params string[] parts)
    {
        using var memory = new MemoryStream();
        using (var zip = new ZipArchive(memory, ZipArchiveMode.Create, leaveOpen: true))
            foreach (var part in parts)
                using (var content = zip.CreateEntry(part).Open())
                    content.Write("x"u8);
        return memory.ToArray();
    }
}
