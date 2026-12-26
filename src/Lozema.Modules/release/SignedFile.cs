using System.Text.Json;

namespace Lozema.Modules;

/// <summary>A small file with a signature around it. The content is a text inside the file, so a signature never depends on how somebody formats JSON.</summary>
internal static class SignedFile
{
    public static byte[] Write<T>(T content, string privatePem)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(content, ModuleJson.Options);
        return JsonSerializer.SerializeToUtf8Bytes(new Signed(Convert.ToBase64String(bytes), PublisherKey.Sign(bytes, privatePem)), ModuleJson.Options);
    }

    /// <summary>The content, when the holder of the key signed it. Throws <see cref="ModulePackageException"/> otherwise.</summary>
    /// <param name="what">What it should be, for the message.</param>
    public static T Read<T>(ReadOnlySpan<byte> file, string publicPem, string what, int largest)
    {
        try
        {
            var signed = file.Length <= largest ? JsonSerializer.Deserialize<Signed>(file, ModuleJson.Strict) : throw new ModulePackageException($"The {what} is too large.");
            var content = Convert.FromBase64String(signed?.Content ?? "");
            if (signed?.Signature is null || !PublisherKey.Verify(content, signed.Signature, publicPem))
                throw new ModulePackageException($"The {what} is not signed with the key of this publisher.");
            // A later version may write more into it, which this one does not need to know.
            return JsonSerializer.Deserialize<T>(content, ModuleJson.Options) ?? throw new JsonException("It is empty.");
        }
        catch (Exception error) when (error is JsonException or FormatException)
        {
            throw new ModulePackageException($"This is not a {what}, or it is damaged.", error);
        }
    }

    private sealed record Signed(string Content, ModuleSignature Signature);
}
