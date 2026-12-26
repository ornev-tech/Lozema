using System.Collections.Concurrent;
using System.Globalization;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>What a module did.</summary>
public enum ModuleActivityKind
{
    /// <summary>It answered a call. The detail is the page, action, part, event or step.</summary>
    Call,
    /// <summary>It failed in a call, with the same details.</summary>
    Failure,
    /// <summary>It used its tables. The time is that of the database.</summary>
    Database,
    /// <summary>It read or stored a setting.</summary>
    Setting,
    /// <summary>It told others about an event. The detail is the name.</summary>
    Event,
    /// <summary>It asked another server. The detail is its name.</summary>
    Network,
    /// <summary>It wanted something that it may not have. The detail says what.</summary>
    Refused,
    /// <summary>Its process was ended by the server. The detail says why.</summary>
    Ended,
}

/// <summary>What a module did in one hour, for one company.</summary>
/// <param name="CompanyId">Null for what belongs to no company.</param>
/// <param name="Hour">The beginning of the hour.</param>
public sealed record ActivityLine(string ModuleId, int? CompanyId, DateTime Hour, ModuleActivityKind Kind, string Detail, long Count, long Milliseconds);

/// <summary>
/// Counts what every module does, by the hour. The application counts, not the module, so a module cannot hide anything that goes through the
/// application. What people entered never stands here.
/// </summary>
public sealed partial class ModuleActivity(ModuleStore store, ILogger<ModuleActivity> log)
{
    private const int KeptDays = 90;
    private const int LongestDetail = 200;
    /// <summary>A module chooses some details itself, and must not fill the memory with them.</summary>
    private const int MostLines = 5000;
    private ConcurrentDictionary<(string Module, int Company, DateTime Hour, ModuleActivityKind Kind, string Detail), (long Count, long Milliseconds)> lines = new();

    internal void Add(string moduleId, int? companyId, ModuleActivityKind kind, string detail, TimeSpan time = default)
    {
        var now = DateTime.UtcNow;
        var key = (moduleId, companyId ?? 0, new DateTime(now.Year, now.Month, now.Day, now.Hour, 0, 0, DateTimeKind.Utc), kind, detail.Length > LongestDetail ? detail[..LongestDetail] : detail);
        if (lines.Count >= MostLines && !lines.ContainsKey(key))
            key.Item5 = "…";
        lines.AddOrUpdate(key, (1, (long)time.TotalMilliseconds), (_, before) => (before.Count + 1, before.Milliseconds + (long)time.TotalMilliseconds));
    }

    /// <summary>Writes what was counted since the last time.</summary>
    public async Task SaveAsync(CancellationToken cancellationToken)
    {
        if (lines.IsEmpty)
            return;
        var ready = Interlocked.Exchange(ref lines, new());
        try
        {
            await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
            await using var batch = new NpgsqlBatch(connection);
            // In one order everywhere, so that two servers never wait for each other in a circle.
            foreach (var (key, value) in ready.OrderBy(one => one.Key))
                batch.BatchCommands.Add(new("""
                    INSERT INTO "ModuleActivity" ("ModuleId", "CompanyId", "Hour", "Kind", "Detail", "Count", "Milliseconds") VALUES ($1, $2, $3, $4, $5, $6, $7)
                    ON CONFLICT ("ModuleId", "CompanyId", "Hour", "Kind", "Detail") DO UPDATE SET "Count" = "ModuleActivity"."Count" + excluded."Count", "Milliseconds" = "ModuleActivity"."Milliseconds" + excluded."Milliseconds"
                    """)
                {
                    Parameters = { new() { Value = key.Module }, new() { Value = key.Company }, new() { Value = key.Hour }, new() { Value = key.Kind.ToString() }, new() { Value = key.Detail.Replace("\0", "", StringComparison.Ordinal) }, new() { Value = value.Count }, new() { Value = value.Milliseconds } },
                });
            await batch.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is NpgsqlException or TimeoutException)
        {
            foreach (var (key, value) in ready)
                lines.AddOrUpdate(key, value, (_, newer) => (newer.Count + value.Count, newer.Milliseconds + value.Milliseconds));
            LogNotSaved(error);
        }
    }

    /// <summary>Removes what is older than 90 days.</summary>
    internal static async Task ForgetAsync(NpgsqlConnection connection, CancellationToken cancellationToken) =>
        await connection.RunAsync($"""DELETE FROM "ModuleActivity" WHERE "Hour" < now() - interval '{KeptDays.ToString(CultureInfo.InvariantCulture)} days'""", cancellationToken).ConfigureAwait(false);

    /// <summary>What a module did since a moment, the most often first. Hours and companies are put together.</summary>
    public async Task<IReadOnlyList<ActivityLine>> ReadAsync(string moduleId, DateTime since, CancellationToken cancellationToken)
    {
        await SaveAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        return await connection.ReadAsync("""
            SELECT max("Hour"), "Kind", "Detail", sum("Count")::bigint, sum("Milliseconds")::bigint FROM "ModuleActivity" WHERE "ModuleId" = $1 AND "Hour" >= $2 GROUP BY "Kind", "Detail" ORDER BY 4 DESC, 3 LIMIT 200
            """, row => new ActivityLine(moduleId, null, row.GetDateTime(0), Enum.Parse<ModuleActivityKind>(row.GetString(1)), row.GetString(2), row.GetInt64(3), row.GetInt64(4)), cancellationToken, moduleId, since).ConfigureAwait(false);
    }

    [LoggerMessage(1, LogLevel.Warning, "What modules did could not be saved this time")]
    private partial void LogNotSaved(Exception error);
}
