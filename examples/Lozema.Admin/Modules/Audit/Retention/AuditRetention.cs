using System.Data;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Audit;

public sealed class RetentionResponse : ServiceResponse
{
    public required int Years { get; init; }
    /// <summary>Entries in the daily log, and older ones in the archive.</summary>
    public required long Recent { get; init; }
    public required long Archived { get; init; }
    public DateTime? Oldest { get; init; }
    /// <summary>Entries that are older than the period and that no hold keeps. Nothing removes them.</summary>
    public required long Ended { get; init; }
    /// <summary>Entries that are older than the period and that a hold keeps.</summary>
    public required long Held { get; init; }
    /// <summary>The holds in force first, then the released ones, the newest of each first.</summary>
    public required IReadOnlyList<AuditHold> Holds { get; init; }
}

public sealed class AuditHold
{
    public int Id { get; set; }
    public string Reason { get; set; } = "";
    public string? RecordType { get; set; }
    public string? RecordId { get; set; }
    public string? Username { get; set; }
    public DateTime? FromTime { get; set; }
    public DateTime? ToTime { get; set; }
    public DateTime PlacedDate { get; set; }
    public string? PlacedBy { get; set; }
    public DateTime? ReleasedDate { get; set; }
    public string? ReleasedBy { get; set; }
    public string? ReleaseReason { get; set; }
}

public sealed class RetentionYearsRequest : ServiceRequest
{
    public int? Years { get; set; }
}

/// <summary>What is empty does not narrow the hold, so one with only a reason keeps the whole log.</summary>
public sealed class PlaceHoldRequest : ServiceRequest
{
    public string? Reason { get; set; }
    public string? RecordType { get; set; }
    public string? RecordId { get; set; }
    public int? UserId { get; set; }
    public DateTime? FromTime { get; set; }
    /// <summary>The first moment after the hold.</summary>
    public DateTime? ToTime { get; set; }
}

public sealed class ReleaseHoldRequest : ServiceRequest
{
    public int? Id { get; set; }
    public string? Reason { get; set; }
}

/// <summary>The period of the audit log and its holds. Every change of them is an entry of the log itself.</summary>
public sealed class AuditRetention(AuditLog log, ITextLocalizer texts)
{
    /// <summary>The same list is a rule of the table. None is shorter than the 12 months of the daily log.</summary>
    public static IReadOnlyList<int> Choices { get; } = [1, 2, 3, 5, 7, 10];
    private const int LongestReason = 500;
    private const int LongestRecordId = 50;

    /// <summary>Whether a hold in force keeps the entry "a".</summary>
    private const string IsHeld = """
        EXISTS (SELECT 1 FROM "AuditHolds" h WHERE h."ReleasedDate" IS NULL
            AND (h."RecordType" IS NULL OR h."RecordType" = a."RecordType") AND (h."RecordId" IS NULL OR h."RecordId" = a."RecordId")
            AND (h."UserId" IS NULL OR h."UserId" = a."UserId")
            AND (h."FromTime" IS NULL OR a."Time" >= h."FromTime") AND (h."ToTime" IS NULL OR a."Time" < h."ToTime"))
        """;

    public RetentionResponse Read(IDbConnection connection)
    {
        var years = connection.ById<AuditRetentionRow>(CompanyRow.FirstId).Years!.Value;
        var counts = connection.Query<Counts>($"""
            SELECT (SELECT count(*) FROM "AuditEntries") AS "Recent", (SELECT count(*) FROM "AuditArchive") AS "Archived", (SELECT min("Time") FROM "AuditRecords") AS "Oldest",
                count(*) FILTER (WHERE old."IsHeld") AS "Held", count(*) FILTER (WHERE NOT old."IsHeld") AS "Ended"
            FROM (SELECT {IsHeld} AS "IsHeld" FROM "AuditRecords" a WHERE a."Time" < now() - make_interval(years => @years)) old
            """, new { years }).Single();
        return new()
        {
            Years = years,
            Recent = counts.Recent,
            Archived = counts.Archived,
            Oldest = counts.Oldest,
            Ended = counts.Ended,
            Held = counts.Held,
            Holds = [.. connection.Query<AuditHold>("""
                SELECT h."AuditHoldId" AS "Id", h."Reason", h."RecordType", h."RecordId", u."Username", h."FromTime", h."ToTime", h."PlacedDate", p."Username" AS "PlacedBy",
                    h."ReleasedDate", r."Username" AS "ReleasedBy", h."ReleaseReason"
                FROM "AuditHolds" h LEFT JOIN "Users" u ON u."UserId" = h."UserId" LEFT JOIN "Users" p ON p."UserId" = h."PlacedByUserId"
                LEFT JOIN "Users" r ON r."UserId" = h."ReleasedByUserId" ORDER BY h."ReleasedDate" DESC NULLS FIRST, h."AuditHoldId" DESC
                """)],
        };
    }

    public void SetYears(IDbConnection connection, int? years)
    {
        if (years is null || !Choices.Contains(years.Value))
            throw new ValidationError("InvalidYears", nameof(RetentionYearsRequest.Years), $"Years is one of {string.Join(", ", Choices)}.");
        var before = AuditLog.Read(connection, new AuditRetentionRow(), CompanyRow.FirstId);
        connection.UpdateById(new AuditRetentionRow { CompanyId = CompanyRow.FirstId, Years = years });
        var after = AuditLog.Read(connection, new AuditRetentionRow(), CompanyRow.FirstId)!;
        log.Write(connection, AuditActions.Update, after, AuditLog.Compare(before, after));
    }

    public void Place(IDbConnection connection, int placedBy, PlaceHoldRequest? request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var recordId = request.RecordId.TrimToNull();
        if (recordId is not null && (request.RecordType is null || recordId.Length > LongestRecordId))
            throw new ValidationError("InvalidRecord", nameof(request.RecordId), RetentionTexts.RecordNeedsType.ToString(texts));
        if (request.RecordType is { Length: > 100 })
            throw new ValidationError("InvalidRecordType", nameof(request.RecordType), "There is no such type.");
        if (request.FromTime >= request.ToTime)
            throw new ValidationError("InvalidPeriod", nameof(request.ToTime), RetentionTexts.PeriodEndsFirst.ToString(texts));
        if (request.UserId is int user && !connection.ExistsById<Administration.UserRow>(user))
            throw new ValidationError("EntityNotFound", nameof(request.UserId), "There is no such person.");
        var id = connection.Query<int>("""
            INSERT INTO "AuditHolds" ("Reason", "RecordType", "RecordId", "UserId", "FromTime", "ToTime", "PlacedByUserId")
            VALUES (@reason, @RecordType, @recordId, @UserId, @from, @to, @placedBy) RETURNING "AuditHoldId"
            """, new { reason = ReasonIn(request.Reason), request.RecordType, recordId, request.UserId, from = Moment(request.FromTime), to = Moment(request.ToTime), placedBy }).Single();
        var hold = AuditLog.Read(connection, new AuditHoldRow(), id)!;
        log.Write(connection, AuditActions.Insert, hold, AuditLog.Compare(null, hold));
    }

    public void Release(IDbConnection connection, int releasedBy, ReleaseHoldRequest? request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var reason = ReasonIn(request.Reason);
        // Reading it locks it, so two people cannot release it at once.
        if (AuditLog.Read(connection, new AuditHoldRow(), request.Id ?? 0) is not AuditHoldRow { ReleasedDate: null } before)
            throw new ValidationError("EntityNotFound", null, RetentionTexts.HoldGone.ToString(texts));
        connection.Execute("""UPDATE "AuditHolds" SET "ReleasedDate" = now(), "ReleasedByUserId" = @releasedBy, "ReleaseReason" = @reason WHERE "AuditHoldId" = @id""",
            new { releasedBy, reason, id = before.AuditHoldId });
        var after = AuditLog.Read(connection, new AuditHoldRow(), before.AuditHoldId!)!;
        log.Write(connection, AuditActions.Update, after, AuditLog.Compare(before, after));
    }

    private string ReasonIn(string? reason) => reason.TrimToNull() is { Length: <= LongestReason } text ? text
        : throw new ValidationError("Required", nameof(PlaceHoldRequest.Reason), RetentionTexts.ReasonNeeded.ToString(texts));

    private static DateTime? Moment(DateTime? sent) => sent?.ToUniversalTime();

    private sealed class Counts
    {
        public long Recent { get; set; }
        public long Archived { get; set; }
        public DateTime? Oldest { get; set; }
        public long Ended { get; set; }
        public long Held { get; set; }
    }
}
