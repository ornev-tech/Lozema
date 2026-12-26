using System.Diagnostics;
using Lozema.Modules.Probe;
using Xunit;

namespace Lozema.Modules.Tests;

/// <summary>The command as somebody types it, in a folder of its own. Making a whole module is tried by tests/modules/scaffold.mjs.</summary>
public sealed class CommandTests : IDisposable
{
    private readonly DirectoryInfo folder = Directory.CreateTempSubdirectory("lozema-command-");

    [Fact]
    public async Task Keys_sign_a_package_and_the_public_one_checks_it()
    {
        await File.WriteAllBytesAsync(InFolder("probe.lzmod"), ModulePackage.Create(ProbePackage.Files()).ToArray(), TestContext.Current.CancellationToken);
        Assert.Equal(0, (await RunAsync("keys", "acme")).Code);
        if (!OperatingSystem.IsWindows())
            Assert.Equal(UnixFileMode.UserRead | UnixFileMode.UserWrite, File.GetUnixFileMode(InFolder("acme.private.pem")));
        Assert.Contains("Nobody signed", (await RunAsync("check", "probe.lzmod", "--key", "acme.public.pem")).Said, StringComparison.Ordinal);
        Assert.Equal(0, (await RunAsync("sign", "probe.lzmod", "--key", "acme.private.pem")).Code);
        var (code, said) = await RunAsync("check", "probe.lzmod", "--key", "acme.public.pem");
        Assert.True(code == 0 && said.Contains("test.probe 1.0.0", StringComparison.Ordinal), said);
        Assert.Contains("is a private key", (await RunAsync("check", "probe.lzmod", "--key", "acme.private.pem")).Said, StringComparison.Ordinal);

        // A second pair with the same name would destroy the first one.
        var before = await File.ReadAllTextAsync(InFolder("acme.private.pem"), TestContext.Current.CancellationToken);
        Assert.Equal(1, (await RunAsync("keys", "acme")).Code);
        Assert.Equal(before, await File.ReadAllTextAsync(InFolder("acme.private.pem"), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task A_new_module_has_a_right_manifest_and_never_replaces_a_folder()
    {
        Assert.Equal(0, (await RunAsync("new", "acme.tasks", "--name-en", "Tasks \"now\"", "--name-ar", "المهام")).Code);
        var manifest = ModuleManifest.Read(await File.ReadAllBytesAsync(InFolder("acme.tasks/src/module.json"), TestContext.Current.CancellationToken));
        Assert.Equal(("acme.tasks", "Tasks \"now\"", "المهام", "Acme.Tasks.dll"), (manifest.Id, manifest.Name.En, manifest.Name.Ar, manifest.Assembly));
        Assert.All(folder.GetFiles("*", SearchOption.AllDirectories), file => Assert.DoesNotContain("__", file.Name + File.ReadAllText(file.FullName), StringComparison.Ordinal));
        Assert.Equal(1, (await RunAsync("new", "acme.tasks")).Code);
        Assert.Equal(1, (await RunAsync("new", "Tasks")).Code);
    }

    [Fact]
    public async Task Releases_stand_in_a_signed_list_and_can_be_withdrawn()
    {
        var cancel = TestContext.Current.CancellationToken;
        await RunAsync("keys", "acme");
        await RunAsync("keys", "other");
        await File.WriteAllBytesAsync(InFolder("one.lzmod"), ModulePackage.Create(ProbePackage.Files()).ToArray(), cancel);
        Assert.Contains("Nobody signed", (await RunAsync("release", "one.lzmod", "--key", "acme.private.pem")).Said, StringComparison.Ordinal);
        await RunAsync("sign", "one.lzmod", "--key", "acme.private.pem");
        Assert.Equal(0, (await RunAsync("release", "one.lzmod", "--key", "acme.private.pem")).Code);

        var key = await File.ReadAllTextAsync(InFolder("acme.private.pem"), cancel);
        var files = ProbePackage.Files(version: "1.1.0-beta.1");
        files[Changelog.English] = System.Text.Encoding.UTF8.GetBytes("## 1.1.0-beta.1\n\n- Better");
        await File.WriteAllBytesAsync(InFolder("two.lzmod"), ModulePackage.Create(files, key).ToArray(), cancel);
        Assert.Equal(0, (await RunAsync("release", "two.lzmod", "--key", "acme.private.pem")).Code);
        // Only who began the list may add to it.
        Assert.Equal(1, (await RunAsync("release", "two.lzmod", "--key", "other.private.pem")).Code);
        // The same version with other content.
        files["web/probe.js"] = [32];
        await File.WriteAllBytesAsync(InFolder("changed.lzmod"), ModulePackage.Create(files, key).ToArray(), cancel);
        Assert.Contains("another content", (await RunAsync("release", "changed.lzmod", "--key", "acme.private.pem")).Said, StringComparison.Ordinal);

        Assert.Equal(1, (await RunAsync("withdraw", "test.probe@3.0.0", "--ar", "خطأ", "--en", "A mistake", "--key", "acme.private.pem")).Code);
        Assert.Equal(0, (await RunAsync("withdraw", "test.probe@1.0.0", "--ar", "خطأ", "--en", "A mistake", "--key", "acme.private.pem")).Code);
        var publicKey = await File.ReadAllTextAsync(InFolder("acme.public.pem"), cancel);
        var list = ReleaseList.Read(await File.ReadAllBytesAsync(InFolder(ReleaseList.FileName), cancel), publicKey);
        Assert.Equal([("1.1.0-beta.1", ReleaseChannel.Beta, "two.lzmod", false), ("1.0.0", ReleaseChannel.Stable, "one.lzmod", true)],
            list.Releases.Select(one => (one.Version.ToString(), one.Channel, one.File.ToString(), one.Withdrawn is not null)));
        Assert.Contains("- Better", list.Releases[0].Notes!.En, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("destroy")]
    [InlineData("new")]
    [InlineData("pack", ".", "--wrong", "x")]
    [InlineData("check", "missing.lzmod")]
    public async Task A_mistake_is_said_in_one_line(params string[] typed)
    {
        var (code, said) = await RunAsync(typed);
        Assert.Equal((1, 1), (code, said.Trim().Split('\n').Length));
    }

    public void Dispose() => folder.Delete(recursive: true);

    private string InFolder(string path) => Path.Combine(folder.FullName, path);

    private async Task<(int Code, string Said)> RunAsync(params string[] typed)
    {
        using var command = Process.Start(new ProcessStartInfo("dotnet", [Path.Combine(AppContext.BaseDirectory, "Lozema.Modules.Cli.dll"), .. typed])
        {
            WorkingDirectory = folder.FullName,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        })!;
        var said = await Task.WhenAll(command.StandardOutput.ReadToEndAsync(TestContext.Current.CancellationToken), command.StandardError.ReadToEndAsync(TestContext.Current.CancellationToken));
        await command.WaitForExitAsync(TestContext.Current.CancellationToken);
        return (command.ExitCode, string.Concat(said));
    }
}
