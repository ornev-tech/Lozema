using System.IO.Compression;
using System.Text;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Xunit;

namespace Lozema.Modules.Tests;

public sealed class PackageTests
{
    [Fact]
    public void A_package_comes_back_as_it_was_and_twice_the_same()
    {
        var package = ModulePackage.Create(ProbePackage.Files());
        var read = ModulePackage.Read(package.ToArray());
        Assert.Equal((package.Checksum, "test.probe-1.0.0.lzmod", package.Files.Count), (read.Checksum, read.FileName, read.Files.Count));
        Assert.Equal(package.ToArray(), ModulePackage.Create(ProbePackage.Files()).ToArray());
        Assert.Null(read.Signature);
    }

    [Fact]
    public void Only_the_holder_of_the_key_can_sign()
    {
        var (own, other) = (PublisherKey.Create(), PublisherKey.Create());
        var package = ModulePackage.Read(ModulePackage.Create(ProbePackage.Files(), own.Private).ToArray());
        Assert.True(package.IsSignedBy(own.Public));
        Assert.False(package.IsSignedBy(other.Public));
        Assert.Equal((PublisherKey.IdOf(own.Private), PublisherKey.IdOf(own.Public)), (package.Signature!.KeyId, package.Signature.KeyId));
    }

    [Fact]
    public void A_changed_file_is_found()
    {
        var content = ModulePackage.Create(ProbePackage.Files(), PublisherKey.Create().Private).ToArray();
        Refused(Changed(content, zip => Replace(zip, "web/probe.js", "alert(1)")), "differ from its list");
        Refused(Changed(content, zip => Replace(zip, "web/new.js", "alert(1)")), "differ from its list");
        Refused(Changed(content, zip => zip.GetEntry("web/probe.js")!.Delete()), "differ from its list");
        Refused(Changed(content, zip => Replace(zip, "WEB/probe.js", "alert(1)")), "twice");
    }

    [Fact]
    public void Somebody_who_changes_the_list_too_loses_the_signature()
    {
        var key = PublisherKey.Create();
        var signed = ModulePackage.Create(ProbePackage.Files(), key.Private);
        var files = ProbePackage.Files();
        files["web/probe.js"] = "alert(1)"u8.ToArray();
        var forged = Changed(ModulePackage.Create(files).ToArray(), zip => Replace(zip, "signature.json", System.Text.Json.JsonSerializer.Serialize(signed.Signature, ModuleJson.Options)));
        Assert.False(ModulePackage.Read(forged).IsSignedBy(key.Public));
    }

    [Theory]
    [InlineData("../evil.dll")]
    [InlineData("lib/../../evil.dll")]
    [InlineData("/etc/passwd")]
    [InlineData("web/.htaccess")]
    [InlineData("web\\evil.js")]
    [InlineData("run.sh")]
    [InlineData("web/kit/react.js")]
    [InlineData("web/pages/Kit/react.js")]
    public void A_path_out_of_the_folders_is_refused(string path)
    {
        var files = ProbePackage.Files();
        files[path] = [1];
        Assert.Contains(Assert.Throws<ModulePackageException>(() => ModulePackage.Create(files)).Problems, problem => problem.Contains(path, StringComparison.Ordinal));
    }

    [Fact]
    public void A_file_that_becomes_too_large_is_stopped_while_it_is_read()
    {
        var bomb = Changed(ModulePackage.Create(ProbePackage.Files()).ToArray(), zip =>
        {
            using var stream = zip.CreateEntry("web/large.svg", CompressionLevel.Fastest).Open();
            var part = new byte[1_000_000];
            for (var i = 0; i <= ModulePackage.LargestContent / part.Length; i++)
                stream.Write(part);
        });
        Assert.True(bomb.Length < ModulePackage.LargestFile);
        Refused(bomb, "larger than");
    }

    [Fact]
    public void Something_else_is_no_package()
    {
        Refused([1, 2, 3], "not a package");
        Refused([], "not a package");
    }

    [Fact]
    public void Every_mistake_is_named_at_once()
    {
        var files = ProbePackage.Files();
        files["texts/ar.json"] = """{ "a": "أ" }"""u8.ToArray();
        files["migrations/0003_gap.up.sql"] = files["migrations/0003_gap.down.sql"] = [];
        files["migrations/0004_alone.up.sql"] = [];
        files["lib/Lozema.Modules.dll"] = [];
        var problems = Assert.Throws<ModulePackageException>(() => ModulePackage.Create(files)).Problems;
        Assert.Equal(4, problems.Count);
    }

    [Fact]
    public void The_manifest_is_checked()
    {
        var text = Encoding.UTF8.GetString(ProbePackage.Files()[ModuleManifest.FileName]);
        foreach (var (from, to, says) in new[]
        {
            ("\"schema\":1", "\"schema\":2", "schema 2"),
            ("test.probe", "core.probe", "id \"core.probe\""),
            ("test.probe", "Test.Probe", "id"),
            ("test.probe", "test.pro_be", "id"),
            ("\"implies\":[\"See\"]", "\"implies\":[\"Nothing\"]", "Nothing"),
            ("\"right\":\"See\"", "\"right\":\"Other\"", "Other"),
            ("\"license\":\"MIT\"", "\"license\":\"MIT\",\"unknown\":1", "unknown"),
            ("\"core\":\"*\"", "\"core\":\"newest\"", "newest"),
            ("\"dependencies\":{}", "\"dependencies\":{\"test.probe\":\"*\"}", "test.probe"),
        })
        {
            Assert.Contains(from, text, StringComparison.Ordinal);
            var problems = Assert.Throws<ModulePackageException>(() => ModuleManifest.Read(Encoding.UTF8.GetBytes(text.Replace(from, to, StringComparison.Ordinal)))).Problems;
            Assert.Contains(problems, problem => problem.Contains(says, StringComparison.Ordinal));
        }
    }

    [Fact]
    public void A_module_must_fit_its_manifest()
    {
        var manifest = ModuleManifest.Read(ProbePackage.Files()[ModuleManifest.FileName]);
        Assert.Contains(Assert.Throws<ModulePackageException>(() => new ModuleApplication(new ProbeModule(), manifest with { Rights = [], Menu = [] })).Problems, problem => problem.Contains("See", StringComparison.Ordinal));
        Assert.Contains(Assert.Throws<ModulePackageException>(() => new ModuleApplication(new ProbeModule(), manifest with { Menu = [new("missing", manifest.Name, "box")] })).Problems, problem => problem.Contains("missing", StringComparison.Ordinal));
    }

    [Fact]
    public void Values_in_markup_are_encoded_and_markup_is_not()
    {
        var name = "<script>\"'&سلام";
        Html inner = $"<b>{name}</b>";
        Html all = $"<p title=\"{name}\">{inner}{(string?)null}{new[] { inner, inner }.Length}{new List<Html> { inner }}{1234.5}</p>";
        const string encoded = "&lt;script&gt;&quot;&#x27;&amp;سلام";
        Assert.Equal($"<p title=\"{encoded}\"><b>{encoded}</b>2<b>{encoded}</b>1234.5</p>", all.ToString());
    }

    [Fact]
    public void Modules_start_after_those_they_need_and_a_circle_is_found()
    {
        var (a, b, c) = (Module("test.a", new { }), Module("test.b", new Dictionary<string, string> { ["test.a"] = "^1.0.0" }), Module("test.c", new Dictionary<string, string> { ["test.b"] = "^2.0.0", ["test.missing"] = "*" }));
        Assert.Equal(["test.a", "test.b", "test.c"], ModulePlan.InOrder([c, b, a]).Select(module => module.Id));
        var version = SemanticVersion.Parse("0.1.0");
        var installed = new[] { a, b }.ToDictionary(module => module.Id);
        Assert.Equal([ModuleObstacles.DependencyVersion, ModuleObstacles.MissingDependency], ModulePlan.Obstacles(c, version, installed).Select(obstacle => obstacle.Code));
        Assert.Equal([ModuleObstacles.NeededInOtherVersion], ModulePlan.Obstacles(a with { Version = SemanticVersion.Parse("2.0.0") }, version, installed).Select(obstacle => obstacle.Code));
        Assert.Equal([ModuleObstacles.Circle], ModulePlan.Obstacles(Module("test.a", new Dictionary<string, string> { ["test.b"] = "*" }), version, installed).Select(obstacle => obstacle.Code));
        Assert.Equal([ModuleObstacles.Core], ModulePlan.Obstacles(a with { Core = VersionRange.Parse(">=9.0.0") }, version, installed).Select(obstacle => obstacle.Code));

        static ModuleManifest Module(string id, object dependencies) => ModuleManifest.Read(ProbePackage.Files(id, dependencies: dependencies)[ModuleManifest.FileName]);
    }

    private static void Refused(byte[] content, string says) =>
        Assert.Contains(says, Assert.Throws<ModulePackageException>(() => ModulePackage.Read(content)).Message, StringComparison.Ordinal);

    private static byte[] Changed(byte[] content, Action<ZipArchive> change)
    {
        using var stream = new MemoryStream();
        stream.Write(content);
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Update, leaveOpen: true))
            change(zip);
        return stream.ToArray();
    }

    private static void Replace(ZipArchive zip, string path, string text)
    {
        zip.GetEntry(path)?.Delete();
        using var writer = new StreamWriter(zip.CreateEntry(path).Open());
        writer.Write(text);
    }
}
