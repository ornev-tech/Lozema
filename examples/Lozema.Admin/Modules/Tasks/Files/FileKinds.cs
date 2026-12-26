using System.IO.Compression;
using System.Text;
using Lozema.Admin.Sales;

namespace Lozema.Admin.Tasks;

/// <summary>Groups of files that an administrator allows or not. Stored in the settings, so none of them ever changes its name.</summary>
[EnumKey("Tasks.FileKind")]
public abstract class FileKind : StringEnum
{
    [DescriptionText("صور")]
    public const string Picture = "picture";
    [DescriptionText("PDF")]
    public const string Pdf = "pdf";
    [DescriptionText("مستندات Office")]
    public const string Office = "office";
    [DescriptionText("نصوص وCSV")]
    public const string Text = "text";
    [DescriptionText("ملفات مضغوطة ZIP")]
    public const string Archive = "archive";
    [DescriptionText("صوت وفيديو")]
    public const string Media = "media";
}

/// <summary>
/// SEC-12. What a file is, by its first bytes and its parts and never by its name alone. The name decides only between kinds that look the
/// same inside, and a name that says something else than the content is refused: whoever opens the file later goes by the name.
/// </summary>
/// <param name="ContentType">What the server says when it sends the file. Never one that a browser runs.</param>
public sealed record KnownFile(string Kind, string ContentType, int? Width = null, int? Height = null)
{
    private const int MostParts = 20_000;

    private static readonly Dictionary<string, (string ContentType, string Part)> OfficeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".docx"] = ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "word/"),
        [".xlsx"] = ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xl/"),
        [".pptx"] = ("application/vnd.openxmlformats-officedocument.presentationml.presentation", "ppt/"),
        [".odt"] = ("application/vnd.oasis.opendocument.text", "mimetype"),
        [".ods"] = ("application/vnd.oasis.opendocument.spreadsheet", "mimetype"),
        [".odp"] = ("application/vnd.oasis.opendocument.presentation", "mimetype"),
    };

    /// <summary>For the field that chooses files. The server looks inside all the same.</summary>
    public static IReadOnlyDictionary<string, IReadOnlyList<string>> Endings { get; } = new Dictionary<string, IReadOnlyList<string>>
    {
        [FileKind.Picture] = [".png", ".jpg", ".jpeg", ".webp", ".gif"], [FileKind.Pdf] = [".pdf"], [FileKind.Office] = [.. OfficeTypes.Keys], [FileKind.Text] = [".txt", ".csv", ".md"],
        [FileKind.Archive] = [".zip"], [FileKind.Media] = [".mp4", ".webm", ".mp3", ".wav"],
    };

    /// <summary>Whether the browser may show it on a page of ours: pictures and PDF.</summary>
    public static bool CanShow(string contentType) => contentType is "image/png" or "image/jpeg" or "image/webp" or "image/gif" or "application/pdf";

    /// <summary>Null for a file that is not known, broken, or named as something else.</summary>
    public static KnownFile? Read(string name, byte[] content)
    {
        ArgumentNullException.ThrowIfNull(name);
        ArgumentNullException.ThrowIfNull(content);
        var ending = Path.GetExtension(name);
        ReadOnlySpan<byte> file = content;
        if (PictureFile.Read(file) is { } picture)
            return Named(new(FileKind.Picture, picture.ContentType, picture.Width, picture.Height), picture.ContentType switch { "image/jpeg" => [".jpg", ".jpeg"], "image/png" => [".png"], _ => [".webp"] });
        if ((file.StartsWith("GIF87a"u8) || file.StartsWith("GIF89a"u8)) && file.Length > 13 && file[^1] == 0x3B)
            return Named(new(FileKind.Picture, "image/gif", file[6] | (file[7] << 8), file[8] | (file[9] << 8)), [".gif"]);
        if (file.StartsWith("%PDF-"u8))
            return file[Math.Max(0, file.Length - 2048)..].IndexOf("%%EOF"u8) >= 0 ? Named(new(FileKind.Pdf, "application/pdf"), [".pdf"]) : null;
        if (file.StartsWith("PK\x03\x04"u8))
            return Zip(ending, content);
        if (file.Length > 12 && file[4..].StartsWith("ftyp"u8))
            return Named(new(FileKind.Media, "video/mp4"), [".mp4"]);
        if (file.StartsWith((ReadOnlySpan<byte>)[0x1A, 0x45, 0xDF, 0xA3]))
            return Named(new(FileKind.Media, "video/webm"), [".webm"]);
        if (file.StartsWith("RIFF"u8) && file.Length > 12 && file[8..].StartsWith("WAVE"u8))
            return Named(new(FileKind.Media, "audio/wav"), [".wav"]);
        if (ending.Equals(".mp3", StringComparison.OrdinalIgnoreCase))
            return file.StartsWith("ID3"u8) || (file.Length > 2 && file[0] == 0xFF && (file[1] & 0xE6) == 0xE2) ? new(FileKind.Media, "audio/mpeg") : null;
        // Sent as plain words, whatever stands in it: a page with a script is then only its source.
        return Endings[FileKind.Text].Contains(ending, StringComparer.OrdinalIgnoreCase) && IsText(content) ? new(FileKind.Text, "text/plain; charset=utf-8") : null;

        KnownFile? Named(KnownFile found, string[] endings) => endings.Contains(ending, StringComparer.OrdinalIgnoreCase) ? found : null;
    }

    private static KnownFile? Zip(string ending, byte[] content)
    {
        try
        {
            using var zip = new ZipArchive(new MemoryStream(content), ZipArchiveMode.Read);
            // Only the list of the parts is read. Nothing is unpacked, so a small file cannot fill the memory.
            if (zip.Entries.Count is 0 or > MostParts)
                return null;
            if (ending.Equals(".zip", StringComparison.OrdinalIgnoreCase))
                return new(FileKind.Archive, "application/zip");
            if (!OfficeTypes.TryGetValue(ending, out var type) || zip.Entries.Any(part => part.FullName.EndsWith("vbaProject.bin", StringComparison.OrdinalIgnoreCase)))
                return null;
            if (type.Part != "mimetype")
                return zip.GetEntry("[Content_Types].xml") is not null && zip.Entries.Any(part => part.FullName.StartsWith(type.Part, StringComparison.Ordinal)) ? new(FileKind.Office, type.ContentType) : null;
            if (zip.GetEntry("mimetype") is not { Length: < 200 } said)
                return null;
            using var reader = new StreamReader(said.Open(), Encoding.ASCII);
            var words = new char[200];
            var read = reader.ReadBlock(words, 0, words.Length);
            return new string(words, 0, read).Trim() == type.ContentType ? new(FileKind.Office, type.ContentType) : null;
        }
        catch (InvalidDataException)
        {
            return null;
        }
    }

    /// <summary>UTF-8, or the letters that an Arabic Windows writes, which are bytes without a zero or other control signs.</summary>
    private static bool IsText(ReadOnlySpan<byte> file) => !file.ContainsAnyExcept(TextBytes);

    private static readonly System.Buffers.SearchValues<byte> TextBytes = System.Buffers.SearchValues.Create([.. Enumerable.Range(0x20, 0xE0).Select(one => (byte)one).Where(one => one != 0x7F), (byte)'\t', (byte)'\n', (byte)'\r', 0x0C]);
}
