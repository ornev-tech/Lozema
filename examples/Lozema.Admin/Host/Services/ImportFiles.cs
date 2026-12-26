using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using ClosedXML.Excel;
using Microsoft.Extensions.Caching.Memory;

namespace Lozema.Admin.Host.Services;

/// <param name="Number">As Excel shows it. The names of the columns are row 1.</param>
public sealed record ImportRow(int Number, IReadOnlyList<string> Cells)
{
    public string Cell(int? column) => column is int at && at < Cells.Count ? Cells[at].Trim() : "";
}

public sealed partial record ImportFile(IReadOnlyList<string> Columns, IReadOnlyList<ImportRow> Rows)
{
    /// <summary>In bytes.</summary>
    public const int Largest = 5_000_000;
    /// <summary>A longer file is refused, and never cut off without a word.</summary>
    public const int MostRows = 2_000;
    public const int MostColumns = 50;
    /// <summary>A small packed file can hold one that fills the memory of the server.</summary>
    private const int LargestUnpacked = 30_000_000;
    /// <summary>Excel writes about ten, and a few more for each sheet.</summary>
    private const int MostParts = 1_000;

    /// <summary>
    /// SEC-12. An Excel or CSV file, told apart by its content and not by its name. Formulas are not worked out: only the value that
    /// Excel stored beside a formula is read.
    /// </summary>
    public static ImportFile Read(byte[] file, ITextLocalizer texts)
    {
        ArgumentNullException.ThrowIfNull(file);
        if (file.Length > Largest)
            throw Refuse("FileTooLarge", ImportTexts.TooLarge, texts);
        var rows = file.AsSpan().StartsWith("PK\x03\x04"u8) ? ExcelRows(file, texts) : CsvRows(file, texts);
        // Rows without anything are left out, but the others keep the numbers that the person sees.
        rows = [.. rows.Where(row => row.Cells.Any(cell => !string.IsNullOrWhiteSpace(cell)))];
        if (rows is not [{ Number: 1 } first, ..])
            throw Refuse("NoColumns", ImportTexts.NoColumns, texts);
        if (rows.Count - 1 > MostRows)
            throw new ValidationError("TooManyRows", null, string.Format(CultureInfo.CurrentCulture, ImportTexts.TooManyRows.ToString(texts), MostRows.ToString("N0", CultureInfo.InvariantCulture)));
        if (rows.Any(row => row.Cells.Count > MostColumns))
            throw new ValidationError("TooManyColumns", null, string.Format(CultureInfo.CurrentCulture, ImportTexts.TooManyColumns.ToString(texts), MostColumns));
        return new([.. first.Cells.Select(name => name.Trim())], [.. rows.Skip(1)]);
    }

    private static ValidationError Refuse(string code, LocalText text, ITextLocalizer texts) => new(code, null, text.ToString(texts));

    private static List<ImportRow> ExcelRows(byte[] file, ITextLocalizer texts)
    {
        try
        {
            CheckUnpackedSize(file, texts);
            using var book = new XLWorkbook(new MemoryStream(file));
            var rows = new List<ImportRow>();
            // Only the cells in use: one at the far end of the sheet must not make millions of empty ones.
            foreach (var row in book.Worksheets.First().RowsUsed())
            {
                var cells = new List<string>();
                foreach (var cell in row.CellsUsed())
                {
                    var column = cell.Address.ColumnNumber;
                    if (column > MostColumns)
                    {
                        cells.AddRange(Enumerable.Repeat("", MostColumns + 1 - cells.Count));
                        break;
                    }
                    cells.AddRange(Enumerable.Repeat("", column - 1 - cells.Count));
                    cells.Add(TextOf(cell));
                }
                rows.Add(new(row.RowNumber(), cells));
                if (rows.Count > MostRows * 2)
                    break;
            }
            return rows;
        }
        catch (Exception error) when (error is not ValidationError and not OutOfMemoryException)
        {
            // The library has no exception of its own for a broken file: it throws whatever its XML or zip reader does.
            throw new ValidationError("NotATable", null, ImportTexts.NotATable.ToString(texts), error);
        }
    }

    /// <summary>Unpacks and counts, because the sizes that a zip file states can be false.</summary>
    private static void CheckUnpackedSize(byte[] file, ITextLocalizer texts)
    {
        using var zip = new ZipArchive(new MemoryStream(file), ZipArchiveMode.Read);
        if (zip.Entries.Count > MostParts)
            throw Refuse("FileTooLarge", ImportTexts.TooLarge, texts);
        var buffer = new byte[81_920];
        long total = 0;
        foreach (var part in zip.Entries)
        {
            using var content = part.Open();
            for (int read; (read = content.Read(buffer)) > 0;)
            {
                total += read;
                if (total > LargestUnpacked)
                    throw Refuse("FileTooLarge", ImportTexts.TooLarge, texts);
            }
        }
    }

    private static string TextOf(IXLCell cell)
    {
        var value = cell.CachedValue;
        if (value.IsNumber)
        {
            var number = value.GetNumber();
            var isPercent = cell.Style.NumberFormat.NumberFormatId is 9 or 10 || cell.Style.NumberFormat.Format.Contains('%', StringComparison.Ordinal);
            if (isPercent)
                number *= 100;
            // The way through decimal hides that 0.1 + 0.2 is not 0.3 for a computer.
            var text = Math.Abs(number) < 1e15 ? Convert.ToDecimal(number).ToString(CultureInfo.InvariantCulture) : number.ToString(CultureInfo.InvariantCulture);
            return isPercent ? text + "%" : text;
        }
        return value.IsDateTime ? value.GetDateTime().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : value.ToString(CultureInfo.InvariantCulture);
    }

    private static List<ImportRow> CsvRows(byte[] file, ITextLocalizer texts)
    {
        var text = Decoded(file);
        if (text.Contains('\0', StringComparison.Ordinal))
            throw Refuse("NotATable", ImportTexts.NotATable, texts);
        var separator = SeparatorOf(text);
        var rows = new List<ImportRow>();
        var cells = new List<string>();
        var cell = new StringBuilder();
        var isQuoted = false;
        for (var at = 0; at <= text.Length; at++)
        {
            var now = at < text.Length ? text[at] : '\n';
            if (isQuoted && at < text.Length)
            {
                if (now != '"')
                    cell.Append(now);
                else if (at + 1 < text.Length && text[at + 1] == '"')
                    cell.Append(text[++at]);
                else
                    isQuoted = false;
            }
            else if (now == '"' && cell.Length == 0)
            {
                isQuoted = true;
            }
            else if (now == separator || now == '\n')
            {
                cells.Add(Unguarded(cell.ToString()));
                cell.Clear();
                if (now != '\n')
                    continue;
                rows.Add(new(rows.Count + 1, cells));
                cells = [];
                if (rows.Count > MostRows * 2)
                    break;
            }
            else if (now != '\r')
            {
                cell.Append(now);
            }
        }
        return rows;
    }

    /// <summary>UTF-8, or what Excel writes on an Arabic Windows when the person chooses the plain "CSV".</summary>
    private static string Decoded(byte[] file)
    {
        try
        {
            using var reader = new StreamReader(new MemoryStream(file), new UTF8Encoding(false, throwOnInvalidBytes: true), detectEncodingFromByteOrderMarks: true);
            return reader.ReadToEnd();
        }
        catch (DecoderFallbackException)
        {
            return CodePagesEncodingProvider.Instance.GetEncoding(1256)!.GetString(file);
        }
    }

    private static readonly char[] separators = [',', ';', '\t'];

    /// <summary>Excel writes the separator of the country that the computer is set to.</summary>
    private static char SeparatorOf(string text)
    {
        var line = QuotedPart().Replace(text, "");
        var end = line.IndexOf('\n', StringComparison.Ordinal);
        line = end < 0 ? line : line[..end];
        return separators.MaxBy(mark => line.Count(letter => letter == mark));
    }

    /// <summary>Takes off the mark that <see cref="ListExport"/> puts before a text that looks like a formula.</summary>
    private static string Unguarded(string text) => text.StartsWith('\'') && ListExport.IsRisky(text[1..]) ? text[1..] : text;

    [GeneratedRegex("\"[^\"]*\"")]
    private static partial Regex QuotedPart();
}

/// <summary>
/// The file that each person is importing, between reading it and saving it. It is in the memory of this server for half an hour
/// and nowhere else; a new file takes the place of the one before.
/// </summary>
public sealed class ImportFiles(ITextLocalizer texts) : IDisposable
{
    private sealed record Kept(string Token, ImportFile File);

    private readonly MemoryCache files = new(new MemoryCacheOptions());

    public string Keep(string userId, ImportFile file)
    {
        var token = Guid.NewGuid().ToString("N");
        files.Set(userId, new Kept(token, file), new MemoryCacheEntryOptions { SlidingExpiration = TimeSpan.FromMinutes(30) });
        return token;
    }

    public ImportFile Find(string userId, string? token) => files.Get<Kept>(userId) is { } kept && kept.Token == token
        ? kept.File
        : throw new ValidationError("FileGone", null, ImportTexts.FileGone.ToString(texts));

    public void Forget(string userId) => files.Remove(userId);

    public void Dispose() => files.Dispose();
}

/// <summary>What people write in a cell.</summary>
public static partial class ImportCells
{
    /// <summary>Without the invisible marks of direction that come along when a text is copied.</summary>
    public static string Plain(string? text) => Invisible().Replace(text ?? "", "").Trim();

    /// <summary>1250.5, 1,250.50, ١٬٢٥٠٫٥ or 15%. Null for anything else: "12,50" could mean two numbers, so it is not guessed.</summary>
    public static decimal? Number(string text)
    {
        var plain = string.Concat(Plain(text).Select(letter => letter switch
        {
            '٫' => '.',
            '٬' => ',',
            _ when char.IsDigit(letter) => (char)('0' + (int)char.GetNumericValue(letter)),
            _ => letter,
        }));
        plain = plain.TrimEnd('%', '٪').TrimEnd();
        return NumberShape().IsMatch(plain) && decimal.TryParse(plain, NumberStyles.Number, CultureInfo.InvariantCulture, out var number) ? number : null;
    }

    [GeneratedRegex(@"[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069\uFEFF]")]
    private static partial Regex Invisible();
    [GeneratedRegex(@"\A-?([0-9]+|[0-9]{1,3}(,[0-9]{3})+)(\.[0-9]+)?\z")]
    private static partial Regex NumberShape();
}

/// <summary>The words of every import. A page reads them as <c>Site.Import.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Import.")]
public static class ImportTexts
{
    public static readonly LocalText NotATable = "الملف ليس ملف Excel أو CSV سليمًا. ملفات Excel القديمة (xls) أو المحمية بكلمة مرور لا تُقرأ.";
    public static readonly LocalText TooLarge = "الملف أكبر من 5 م.ب.";
    public static readonly LocalText NoColumns = "الصف الأول فارغ. اكتب فيه أسماء الأعمدة.";
    public static readonly LocalText TooManyRows = "في الملف أكثر من {0} صف. قسّمه إلى ملفات أصغر.";
    public static readonly LocalText TooManyColumns = "في الملف أكثر من {0} عمودًا.";
    public static readonly LocalText FileGone = "لم يعد الملف على الخادم. اختره مرة أخرى.";
    public static readonly LocalText NotSent = "لم يصل الملف إلى الخادم. حاول مرة أخرى.";
    public static readonly LocalText Needed = "الخلية فارغة، وهذا الحقل مطلوب.";
    public static readonly LocalText NotANumber = "القيمة ليست رقمًا.";
    public static readonly LocalText NotWhole = "القيمة ليست عددًا صحيحًا.";
    public static readonly LocalText TooLong = "النص أطول من {0} حرف.";
    public static readonly LocalText TwiceInFile = "الرمز مكرر في الملف، في الصف {0} أيضًا.";
    public static readonly LocalText UnknownStatus = "الحالة غير معروفة. القيم الممكنة: {0}.";
}
