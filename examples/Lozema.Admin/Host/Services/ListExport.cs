using System.Data;
using System.Text;
using System.Threading.RateLimiting;
using ClosedXML.Excel;
using Lozema.Admin.Audit;
using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Host.Services;

/// <summary>The request of the list that is on the screen, with the same search, filters and order.</summary>
/// <remarks>TimeZone is where the reader is, such as Asia/Riyadh. Every moment is written in it, as on the screen.</remarks>
public class ExportRequest : ListRequest
{
    /// <summary><see cref="ListExport.Excel"/> or <see cref="ListExport.Csv"/>.</summary>
    public string? Format { get; set; }
    /// <summary>The <see cref="ExportColumn{TRow}.Id"/> of each column, in the wanted order. Null for all of them.</summary>
    public List<string>? Columns { get; set; }
    /// <summary>Only these records, by their number. The list decides again which of them its reader may see. Take and Skip leave only one page.</summary>
    public List<string>? Chosen { get; set; }
    /// <summary>A last row with the sums of the columns that have one.</summary>
    public bool HasTotals { get; set; }
}

public sealed record ExportColumnTitle(string Id, string Title);

/// <summary>What the dialog offers.</summary>
public sealed class ExportColumnsResponse : ServiceResponse
{
    public required IReadOnlyList<ExportColumnTitle> Columns { get; init; }
    /// <summary>Whether one of them has a sum.</summary>
    public required bool CanTotal { get; init; }
    public int Most => ListExport.Most;
}

/// <param name="Value">A text, a number, or a moment in UTC as a <see cref="DateTime"/>.</param>
public sealed record ExportColumn<TRow>(string Title, Func<TRow, object?> Value)
{
    /// <summary>With the name and the title of a field.</summary>
    public ExportColumn(Field field, ITextLocalizer texts, Func<TRow, object?> value, bool isSummed = false) : this(field.GetTitle(texts), value)
    {
        ArgumentNullException.ThrowIfNull(field);
        (Id, IsSummed) = (field.PropertyName ?? field.Name, isSummed);
    }

    /// <summary>A request chooses the column by this name. Without one it is always in the file.</summary>
    public string? Id { get; init; }
    /// <summary>Its values can be added up: an amount, never a number of a record or a price.</summary>
    public bool IsSummed { get; init; }
}

/// <summary>
/// A list as a file (SEC-13, AR-38, AR-40). The rows come from the handler of the list itself, so a file holds only what its
/// reader may see. A text that a spreadsheet would run as a formula is made harmless, and every export is in the audit log.
/// </summary>
public sealed class ListExport(ITextLocalizer texts, AuditLog log, TimeProvider clock, IUserAccessor user) : IDisposable
{
    public const string Excel = "xlsx";
    public const string Csv = "csv";
    /// <summary>A longer list is refused, and never cut off without a word.</summary>
    public const int Most = 20_000;
    /// <summary>For one person. An export reads the whole list, so nobody may keep the server busy with them.</summary>
    public const int MostInAMinute = 20;
    /// <summary>Records chosen one by one.</summary>
    public const int MostChosen = 1000;
    private const string MomentForm = "dd/mm/yyyy hh:mm";
    private const int WidestColumn = 60;

    private readonly PartitionedRateLimiter<string> pace = PartitionedRateLimiter.Create<string, string>(person =>
        RateLimitPartition.GetFixedWindowLimiter(person, _ => new() { PermitLimit = MostInAMinute, Window = TimeSpan.FromMinutes(1) }));

    public void Dispose() => pace.Dispose();

    public static ExportColumnsResponse Describe<TRow>(IReadOnlyList<ExportColumn<TRow>> columns)
    {
        ArgumentNullException.ThrowIfNull(columns);
        return new() { Columns = [.. columns.Where(column => column.Id is not null).Select(column => new ExportColumnTitle(column.Id!, column.Title))], CanTotal = columns.Any(column => column.IsSummed) };
    }

    public async Task<FileContentResult> WriteAsync<TRow>(IUnitOfWork uow, ExportRequest request, IListHandlerAsync<TRow> list, string fileName,
        IReadOnlyList<ExportColumn<TRow>> columns, CancellationToken cancellationToken) where TRow : class, IRow, new()
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(list);
        if (request.Format is not (Excel or Csv))
            throw new ValidationError("InvalidFormat", nameof(request.Format), "Format is xlsx or csv.");
        columns = Wanted(columns, request.Columns);
        var criteria = request.Chosen is null ? request.Criteria : request.Criteria & In(new TRow(), request.Chosen);
        using (var turn = pace.AttemptAcquire(user.User?.GetIdentifier() ?? ""))
            if (!turn.IsAcquired)
                throw new ValidationError("TooOften", null, ExportTexts.TooOften.ToString(texts));
        var zone = ReaderZone.Of(request.TimeZone);
        var found = await list.ListAsync(uow.Connection, new WholeListRequest
        {
            ContainsText = request.ContainsText,
            EqualityFilter = request.EqualityFilter,
            Criteria = criteria,
            Sort = request.Sort,
            Skip = request.Take > 0 ? request.Skip : 0,
            Take = request.Take is > 0 and <= Most ? request.Take : Most + 1,
            ExcludeTotalCount = true,
        }, cancellationToken);
        if (found.Entities.Count > Most)
            throw new ValidationError("TooMany", null, string.Format(CultureInfo.CurrentCulture, ExportTexts.TooMany.ToString(texts), Most.ToString("N0", CultureInfo.InvariantCulture)));

        var rows = found.Entities.Select(row => columns.Select(column => Shown(column.Value(row), zone)).ToList()).ToList();
        if (request.HasTotals && rows.Count > 0 && columns.Any(column => column.IsSummed))
            rows.Add(TotalsOf(columns, rows));
        var titles = columns.Select(column => column.Title).ToList();
        log.Write(uow.Connection, nameof(AuditActionTexts.Export), new TRow().GetFields().RowIdentifier, "*", null,
        [
            new() { Field = nameof(AuditFieldTexts.ExportedRecords), Type = FieldChange.Number, New = found.Entities.Count },
            new() { Field = nameof(AuditFieldTexts.ExportFormat), Type = FieldChange.Text, New = request.Format },
        ]);
        var today = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        return request.Format == Excel
            ? new(ExcelOf(titles, rows, rows.Count > found.Entities.Count), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") { FileDownloadName = $"{fileName}-{today}.xlsx" }
            : new(CsvOf(titles, rows), "text/csv; charset=utf-8") { FileDownloadName = $"{fileName}-{today}.csv" };
    }

    private static IReadOnlyList<ExportColumn<TRow>> Wanted<TRow>(IReadOnlyList<ExportColumn<TRow>> columns, List<string>? ids)
    {
        if (ids is null)
            return columns;
        if (ids.Count == 0 || ids.Distinct().Count() != ids.Count)
            throw new ValidationError("InvalidColumns", nameof(ExportRequest.Columns), "Columns names each column once, and at least one.");
        // A name that the list does not offer is refused, so nobody finds out what else a record holds.
        return [.. ids.Select(id => columns.FirstOrDefault(column => column.Id == id)
            ?? throw new ValidationError("InvalidColumns", nameof(ExportRequest.Columns), "The list has no such column.")), .. columns.Where(column => column.Id is null)];
    }

    private static BaseCriteria In(IRow row, List<string> chosen)
    {
        if (chosen.Count is 0 or > MostChosen)
            throw new ValidationError("InvalidRecords", nameof(ExportRequest.Chosen), $"Chosen names 1 to {MostChosen} records.");
        var field = row.IdField ?? throw new InvalidOperationException("The records of this list have no number.");
        try
        {
            return new Criteria(field.PropertyName ?? field.Name).In(chosen.Select(id => field.ConvertValue(id, CultureInfo.InvariantCulture)!).ToArray());
        }
        catch (Exception wrong) when (wrong is FormatException or InvalidCastException or OverflowException)
        {
            throw new ValidationError("InvalidRecords", nameof(ExportRequest.Chosen), "This is no number of a record.");
        }
    }

    /// <summary>Under the first column without a sum stands what the row is.</summary>
    private List<object?> TotalsOf<TRow>(IReadOnlyList<ExportColumn<TRow>> columns, List<List<object?>> rows)
    {
        var name = columns.Select((column, at) => (column, at)).FirstOrDefault(one => !one.column.IsSummed, (null!, -1)).at;
        var totals = new List<object?>();
        for (var at = 0; at < columns.Count; at++)
        {
            var values = rows.Select(row => row[at]).Where(value => value is not null).ToList();
            if (at == name)
                totals.Add(ExportTexts.Total.ToString(texts));
            else if (!columns[at].IsSummed)
                totals.Add(null);
            // Whole numbers stay whole.
            else if (values.Exists(value => value is decimal))
                totals.Add(values.Sum(value => Convert.ToDecimal(value, CultureInfo.InvariantCulture)));
            else
                totals.Add(values.Sum(value => Convert.ToInt64(value, CultureInfo.InvariantCulture)));
        }
        return totals;
    }

    private static object? Shown(object? value, TimeZoneInfo zone) => value is DateTime moment
        ? TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(moment, DateTimeKind.Utc), zone) : value;

    /// <summary>Whether a spreadsheet may take a text for a formula or a command.</summary>
    internal static bool IsRisky(string text) => text.TrimStart(' ') is [var first, ..] && first is '=' or '+' or '-' or '@' or '\t' or '\r' or '\n' or '＝' or '＋' or '－' or '＠';

    internal static byte[] ExcelOf(List<string> titles, List<List<object?>> rows, bool hasTotals = false)
    {
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("1");
        sheet.RightToLeft = LozemaCultures.Direction(CultureInfo.CurrentUICulture) == "rtl";
        for (var column = 0; column < titles.Count; column++)
        {
            sheet.Cell(1, column + 1).SetValue(titles[column]);
            var widest = titles[column].Length;
            for (var row = 0; row < rows.Count; row++)
            {
                var cell = sheet.Cell(row + 2, column + 1);
                switch (rows[row][column])
                {
                    case null or "":
                        continue;
                    case DateTime moment:
                        cell.SetValue(moment).Style.DateFormat.Format = MomentForm;
                        widest = Math.Max(widest, MomentForm.Length);
                        break;
                    case string text:
                        cell.SetValue(text);
                        if (IsRisky(text))
                            cell.Style.IncludeQuotePrefix = true;
                        widest = Math.Max(widest, text.Length);
                        break;
                    case var number:
                        cell.SetValue(Convert.ToDecimal(number, CultureInfo.InvariantCulture));
                        if (number is decimal)
                            cell.Style.NumberFormat.Format = "#,##0.00";
                        break;
                }
            }
            sheet.Column(column + 1).Width = Math.Clamp(widest + 3, 12, WidestColumn);
        }
        sheet.Row(1).Style.Font.Bold = true;
        if (hasTotals)
            sheet.Row(rows.Count + 1).Style.Font.Bold = true;
        sheet.SheetView.FreezeRows(1);
        using var file = new MemoryStream();
        book.SaveAs(file);
        return file.ToArray();
    }

    private static byte[] CsvOf(List<string> titles, List<List<object?>> rows)
    {
        var text = new StringBuilder();
        foreach (var row in rows.Prepend([.. titles]))
            text.AppendJoin(',', row.Select(CellOf)).Append("\r\n");
        // Excel knows the encoding only by this mark, and shows Arabic wrongly without it.
        return [.. Encoding.UTF8.Preamble, .. Encoding.UTF8.GetBytes(text.ToString())];
    }

    private static string CellOf(object? value) => value switch
    {
        null => "",
        DateTime moment => moment.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
        string text => Quoted(IsRisky(text) ? "'" + text : text),
        _ => Convert.ToString(value, CultureInfo.InvariantCulture)!,
    };

    private static string Quoted(string text) => text.AsSpan().IndexOfAny(",\"\r\n") >= 0 ? $"\"{text.Replace("\"", "\"\"", StringComparison.Ordinal)}\"" : text;
}

/// <summary>What stands below the columns of a list. A page reads them as <c>Site.Totals.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Totals.")]
public static class TotalsTexts
{
    public static readonly LocalText All = "كل النتائج";
    public static readonly LocalText Choose = "الرقم أسفل عمود {0}";
    public static readonly LocalText Sum = "المجموع";
    public static readonly LocalText Average = "المتوسط";
    public static readonly LocalText Smallest = "الأقل";
    public static readonly LocalText Largest = "الأكبر";
}

/// <summary>The words of every page that exports. A page reads them as <c>Site.Export.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Export.")]
public static class ExportTexts
{
    public static readonly LocalText Export = "تصدير";
    public static readonly LocalText Total = "الإجمالي";
    public static readonly LocalText Done = "نزل الملف: {0}";
    public static readonly LocalText TooMany = "القائمة أطول من {0} سجل. ضيّق البحث أو الفترة ثم صدّر.";
    public static readonly LocalText TooOften = "صدّرت ملفات كثيرة في وقت قصير. انتظر دقيقة ثم حاول مرة أخرى.";
}
