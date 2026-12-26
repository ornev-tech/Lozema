using System.Security.Cryptography;

namespace Lozema.Modules.Cli;

internal static class Signing
{
    public static void MakeKeys(Arguments given)
    {
        var (own, open) = (Path.Combine(given.Out, given.Named + ".private.pem"), Path.Combine(given.Out, given.Named + ".public.pem"));
        if (Path.Exists(own) || Path.Exists(open))
            throw new CommandException($"There are already keys with the name {given.Named} here. A lost private key cannot be made again, so nothing was changed.");
        var (privatePem, publicPem) = PublisherKey.Create();
        var mode = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write };
        if (!OperatingSystem.IsWindows())
            mode.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        using (var writer = new StreamWriter(own, mode))
            writer.Write(privatePem + "\n");
        File.WriteAllText(open, publicPem + "\n");
        Console.WriteLine($"""
            {own}   signs your packages. Keep it secret and out of every repository, with a copy in a safe place.
            {open}   goes to whoever installs your modules, for the settings of their server.
            Key {PublisherKey.IdOf(publicPem)}
            """);
    }

    public static void Sign(Arguments given)
    {
        var package = ModulePackage.Read(File.ReadAllBytes(given.Named));
        var signed = ModulePackage.Create(package.Files, KeyIn(given["key"] ?? throw new CommandException("\"sign\" needs --key with the file of the private key."), isPrivate: true));
        File.WriteAllBytes(given.Named, signed.ToArray());
        Console.WriteLine($"{given.Named} is signed with the key {signed.Signature!.KeyId}.");
    }

    public static string KeyIn(string path, bool isPrivate)
    {
        var pem = File.ReadAllText(path);
        if (isPrivate != pem.Contains("PRIVATE KEY", StringComparison.Ordinal))
            throw new CommandException(isPrivate ? $"{path} is not a private key." : $"{path} is a private key. Give the public one here, and keep this one secret.");
        try
        {
            PublisherKey.IdOf(pem);
            return pem;
        }
        catch (Exception error) when (error is ArgumentException or CryptographicException)
        {
            throw new CommandException($"{path} is not a key that \"lozema-module keys\" made.");
        }
    }
}
