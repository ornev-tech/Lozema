using System.Security.Cryptography;

namespace Lozema.Modules;

/// <summary>Signs packages, and other files that an application takes only from somebody it knows, with ECDSA on the curve P-256.</summary>
public static class PublisherKey
{
    /// <summary>The only way of signing so far, as it is written into a signature.</summary>
    public const string Algorithm = "ecdsa-p256-sha256";

    /// <summary>A new pair of keys as PEM texts. Whoever has the private one can publish in the name of this publisher.</summary>
    public static (string Private, string Public) Create()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        return (key.ExportPkcs8PrivateKeyPem(), key.ExportSubjectPublicKeyInfoPem());
    }

    /// <summary>The public part of a private key.</summary>
    public static string PublicOf(string privatePem)
    {
        using var key = Load(privatePem);
        return key.ExportSubjectPublicKeyInfoPem();
    }

    /// <summary>A short name for a key, from the key itself. Takes a private or a public PEM text.</summary>
    public static string IdOf(string pem)
    {
        using var key = Load(pem);
        return Convert.ToHexStringLower(SHA256.HashData(key.ExportSubjectPublicKeyInfo()))[..16];
    }

    /// <summary>Signs with the private key.</summary>
    public static ModuleSignature Sign(ReadOnlySpan<byte> content, string privatePem)
    {
        using var key = Load(privatePem);
        return new(IdOf(privatePem), Algorithm, Convert.ToBase64String(key.SignData(content, HashAlgorithmName.SHA256))) { PublicKey = key.ExportSubjectPublicKeyInfoPem() };
    }

    /// <summary>Whether this key made the signature for exactly this content.</summary>
    public static bool Verify(ReadOnlySpan<byte> content, ModuleSignature signature, string publicPem)
    {
        ArgumentNullException.ThrowIfNull(signature);
        if (signature.Algorithm != Algorithm)
            return false;
        var value = new byte[signature.Value.Length];
        if (!Convert.TryFromBase64String(signature.Value, value, out var length))
            return false;
        using var key = Load(publicPem);
        return key.VerifyData(content, value.AsSpan(0, length), HashAlgorithmName.SHA256);
    }

    private static ECDsa Load(string pem)
    {
        var key = ECDsa.Create();
        try
        {
            key.ImportFromPem(pem);
            return key.KeySize == 256 ? key : throw new ArgumentException("The key is not on the curve P-256.", nameof(pem));
        }
        catch
        {
            key.Dispose();
            throw;
        }
    }
}

/// <summary>Who signed, how, and the signature in base64.</summary>
public sealed record ModuleSignature(string KeyId, string Algorithm, string Value)
{
    /// <summary>
    /// The public key as the signer claims it. It proves only that two packages have the same signer, never who that is. Older packages do not have it.
    /// </summary>
    public string? PublicKey { get; init; }

    /// <summary>
    /// The name of a signer whose key nobody knows: a long value from the key itself, after a look whether this key made the signature for this content.
    /// Null when it did not.
    /// </summary>
    internal string? SignerOf(ReadOnlySpan<byte> content)
    {
        try
        {
            if (PublicKey is null || !PublisherKey.Verify(content, this, PublicKey))
                return null;
            using var key = ECDsa.Create();
            key.ImportFromPem(PublicKey);
            return Convert.ToHexStringLower(SHA256.HashData(key.ExportSubjectPublicKeyInfo()))[..32];
        }
        catch (Exception error) when (error is ArgumentException or CryptographicException)
        {
            return null;
        }
    }
}
