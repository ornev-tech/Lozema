using System.Buffers;
using System.IO.Compression;

namespace Lozema.AspNetCore.Files;

/// <summary>What a file is, by its bytes. A name that says something else is refused, because whoever opens the file later goes by the name.</summary>
public static class FileContent
{
    private const int MaxParts = 20_000;
    private const int TailLength = 2048;

    private static readonly Dictionary<string, (string Type, string Part)> Office = new(StringComparer.OrdinalIgnoreCase)
    {
        [".docx"] = ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "word/"),
        [".xlsx"] = ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xl/"),
        [".pptx"] = ("application/vnd.openxmlformats-officedocument.presentationml.presentation", "ppt/"),
    };

    private static readonly SearchValues<byte> TextBytes = SearchValues.Create([.. Enumerable.Range(0x20, 0xE0).Select(one => (byte)one).Where(one => one != 0x7F), (byte)'\t', (byte)'\n', (byte)'\r', 0x0C]);

    /// <summary>The endings that are known. There is none among them that a browser would run, such as HTML or SVG.</summary>
    public static IReadOnlyList<string> Endings { get; } = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", .. Office.Keys, ".txt", ".csv", ".md", ".zip"];

    /// <summary>Whether a browser may show it by itself. Everything else is saved.</summary>
    public static bool CanShow(string? type) => type is "image/png" or "image/jpeg" or "image/gif" or "image/webp" or "application/pdf" or "text/plain; charset=utf-8";

    /// <summary>The type to send it with. Null for a file that is not known, is broken, or is named as something else.</summary>
    /// <param name="name">Decides only between kinds that look the same inside.</param>
    /// <param name="content">Has to be able to seek. It stands at its start again afterwards.</param>
    /// <param name="cancel">Ends it.</param>
    public static async Task<string?> TypeOfAsync(string name, Stream content, CancellationToken cancel = default)
    {
        ArgumentNullException.ThrowIfNull(name);
        ArgumentNullException.ThrowIfNull(content);
        var head = new byte[16];
        content.Position = 0;
        var length = await content.ReadAtLeastAsync(head, head.Length, throwOnEndOfStream: false, cancel).ConfigureAwait(false);
        var type = Path.GetExtension(name).ToUpperInvariant() switch
        {
            ".PNG" when StartsWith([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) => "image/png",
            ".JPG" or ".JPEG" when StartsWith([0xFF, 0xD8, 0xFF]) => "image/jpeg",
            ".GIF" when StartsWith("GIF87a"u8) || StartsWith("GIF89a"u8) => "image/gif",
            ".WEBP" when StartsWith("RIFF"u8) && head.AsSpan(8, 4).SequenceEqual("WEBP"u8) => "image/webp",
            ".PDF" when StartsWith("%PDF-"u8) && await EndsAsPdfAsync(content, cancel).ConfigureAwait(false) => "application/pdf",
            ".ZIP" or ".DOCX" or ".XLSX" or ".PPTX" when StartsWith("PK\x03\x04"u8) => ZipType(Path.GetExtension(name), content),
            ".TXT" or ".CSV" or ".MD" when length > 0 && await IsTextAsync(content, cancel).ConfigureAwait(false) => "text/plain; charset=utf-8",
            _ => null,
        };
        content.Position = 0;
        return type;

        bool StartsWith(ReadOnlySpan<byte> start) => head.AsSpan(0, length).StartsWith(start);
    }

    private static async Task<bool> EndsAsPdfAsync(Stream content, CancellationToken cancel)
    {
        var tail = new byte[(int)Math.Min(TailLength, content.Length)];
        content.Position = content.Length - tail.Length;
        await content.ReadExactlyAsync(tail, cancel).ConfigureAwait(false);
        return tail.AsSpan().IndexOf("%%EOF"u8) >= 0;
    }

    /// <summary>Only the list of the parts is read. Nothing is unpacked, so a small file cannot fill the memory.</summary>
    private static string? ZipType(string ending, Stream content)
    {
        content.Position = 0;
        try
        {
            using var zip = new ZipArchive(content, ZipArchiveMode.Read, leaveOpen: true);
            if (zip.Entries.Count is 0 or > MaxParts)
                return null;
            if (!Office.TryGetValue(ending, out var office))
                return "application/zip";
            // A file with macros is refused under these endings: it would run something on the computer of the one who opens it.
            return zip.GetEntry("[Content_Types].xml") is not null && zip.Entries.Any(part => part.FullName.StartsWith(office.Part, StringComparison.Ordinal))
                && !zip.Entries.Any(part => part.FullName.EndsWith("vbaProject.bin", StringComparison.OrdinalIgnoreCase)) ? office.Type : null;
        }
        catch (InvalidDataException)
        {
            return null;
        }
    }

    /// <summary>UTF-8, or the letters that an Arabic Windows writes: bytes without a zero or other control signs.</summary>
    private static async Task<bool> IsTextAsync(Stream content, CancellationToken cancel)
    {
        content.Position = 0;
        var part = new byte[81920];
        while (await content.ReadAsync(part, cancel).ConfigureAwait(false) is var read and > 0)
            if (part.AsSpan(0, read).ContainsAnyExcept(TextBytes))
                return false;
        return true;
    }
}
