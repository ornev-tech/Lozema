namespace Lozema.Admin.Host.Services;

/// <summary>Where the reader is. It decides when a day begins.</summary>
public static class ReaderZone
{
    /// <param name="name">Such as Asia/Riyadh. Only names that the database knows as well.</param>
    public static TimeZoneInfo Of(string? name) =>
        name is { Length: > 0 and < 100 } && TimeZoneInfo.TryFindSystemTimeZoneById(name, out var zone) && zone.HasIanaId ? zone
            : throw new ValidationError("InvalidTimeZone", "TimeZone", "TimeZone is a name such as Asia/Riyadh.");
}
