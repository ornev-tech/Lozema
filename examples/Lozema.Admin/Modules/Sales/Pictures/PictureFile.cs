using System.Buffers.Binary;

namespace Lozema.Admin.Sales;

/// <summary>
/// SEC-12. What a file says it is, read from its content and never from its name or from what the browser claims. Only the kinds that
/// every browser shows, and none that can hold a script.
/// </summary>
public sealed record PictureFile(string ContentType, int Width, int Height)
{
    /// <summary>Null when the file is not a whole PNG, JPEG or WebP picture.</summary>
    public static PictureFile? Read(ReadOnlySpan<byte> file)
    {
        var found = file.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) ? Png(file)
            : file.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? Jpeg(file)
            : file.Length >= 30 && file.StartsWith("RIFF"u8) && file[8..].StartsWith("WEBP"u8) ? WebP(file)
            : null;
        return found is { Width: > 0, Height: > 0 } ? found : null;
    }

    private static PictureFile? Png(ReadOnlySpan<byte> file) =>
        file.Length > 45 && file[12..].StartsWith("IHDR"u8) && file[^8..].StartsWith("IEND"u8)
            ? new("image/png", BinaryPrimitives.ReadInt32BigEndian(file[16..]), BinaryPrimitives.ReadInt32BigEndian(file[20..]))
            : null;

    private static PictureFile? Jpeg(ReadOnlySpan<byte> file)
    {
        if (!file.EndsWith((ReadOnlySpan<byte>)[0xFF, 0xD9]))
            return null;
        // A list of parts, each with its length. The one that starts the picture has its size.
        for (var at = 2; at + 9 < file.Length && file[at] == 0xFF;)
        {
            var kind = file[at + 1];
            if (kind == 0xFF)
            {
                at++;
                continue;
            }
            if (kind is >= 0xC0 and <= 0xCF and not (0xC4 or 0xC8 or 0xCC))
                return new("image/jpeg", BinaryPrimitives.ReadUInt16BigEndian(file[(at + 7)..]), BinaryPrimitives.ReadUInt16BigEndian(file[(at + 5)..]));
            at += 2 + BinaryPrimitives.ReadUInt16BigEndian(file[(at + 2)..]);
        }
        return null;
    }

    private static PictureFile? WebP(ReadOnlySpan<byte> file)
    {
        if (BinaryPrimitives.ReadUInt32LittleEndian(file[4..]) + 8L != file.Length)
            return null;
        var kind = file[12..16];
        if (kind.SequenceEqual("VP8X"u8))
            return new("image/webp", 1 + Three(file[24..]), 1 + Three(file[27..]));
        if (kind.SequenceEqual("VP8 "u8) && file[23..].StartsWith((ReadOnlySpan<byte>)[0x9D, 0x01, 0x2A]))
            return new("image/webp", BinaryPrimitives.ReadUInt16LittleEndian(file[26..]) & 0x3FFF, BinaryPrimitives.ReadUInt16LittleEndian(file[28..]) & 0x3FFF);
        if (kind.SequenceEqual("VP8L"u8) && file[20] == 0x2F)
        {
            var bits = BinaryPrimitives.ReadUInt32LittleEndian(file[21..]);
            return new("image/webp", 1 + (int)(bits & 0x3FFF), 1 + (int)((bits >> 14) & 0x3FFF));
        }
        return null;

        static int Three(ReadOnlySpan<byte> bytes) => bytes[0] | (bytes[1] << 8) | (bytes[2] << 16);
    }
}
