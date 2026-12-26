using System.Data;
using System.Globalization;
using System.Text.Json;

namespace Lozema.Admin.Audit;

/// <summary>
/// SEC-14. Writes who changed what, in the transaction of the change: either both are stored or neither. Entries are never
/// deleted: old ones move to an archive (AuditArchiver), and the period of AuditRetention only counts what has reached its end.
/// </summary>
public sealed class AuditLog(IUserAccessor users, IHttpContextAccessor http)
{
    /// <summary>Locks the record until the end of the transaction and reads it as it is stored. Returns null when there is none.</summary>
    public static IRow? Read(IDbConnection connection, IRow row, object id)
    {
        ArgumentNullException.ThrowIfNull(connection);
        ArgumentNullException.ThrowIfNull(row);
        var stored = row.CreateNew();
        var key = stored.GetIdField();
        connection.Execute($"""SELECT 1 FROM "{stored.GetFields().TableName}" WHERE "{key.Name}" = @id FOR UPDATE""", new { id });
        var query = new SqlQuery().Dialect(connection.GetDialect()).From(stored).Select(key).Where(new Criteria(key) == new ValueCriteria(id));
        foreach (var field in LoggedFields(stored))
        {
            query.Select(field);
            if (TextOf(field) is Field text)
                query.Select(text);
        }
        if (stored.NameField is Field name)
            query.Select(name);
        return query.GetFirst(connection) ? stored : null;
    }

    /// <summary>What differs between two readings of a record. The first is null for a new record, the second for a deleted one.</summary>
    public static IEnumerable<FieldChange> Compare(IRow? before, IRow? after)
    {
        var row = before ?? after ?? throw new ArgumentNullException(nameof(after));
        foreach (var field in LoggedFields(row))
        {
            var (type, old) = before is null ? (null, null) : ValueOf(field, before);
            var (newType, now) = after is null ? (null, null) : ValueOf(field, after);
            if (!Equals(old, now))
                yield return new() { Field = field.PropertyName ?? field.Name, Type = (type ?? newType)!, Old = old, New = now, OldText = Text(before), NewText = Text(after) };

            string? Text(IRow? from) => from is null || TextOf(field) is not Field text ? null : text.AsObject(from)?.ToString();
        }
    }

    /// <summary>Writes one entry about a record as it is after the change, or was before it was deleted. Without a change there is no entry.</summary>
    public void Write(IDbConnection connection, string action, IRow record, IEnumerable<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(connection);
        ArgumentNullException.ThrowIfNull(record);
        Write(connection, action, record.GetFields().RowIdentifier, record.GetIdField().AsObject(record)!, record.NameField?.AsObject(record)?.ToString(), changes);
    }

    public void Write(IDbConnection connection, string action, string recordType, object recordId, string? recordName, IEnumerable<FieldChange> changes)
    {
        var list = changes.ToList();
        if (list.Count == 0 && (action is AuditActions.Update or AuditActions.PermissionChange))
            return;
        var person = users.User;
        var request = http.HttpContext;
        connection.Execute("""
            INSERT INTO "AuditEntries" ("UserId", "Username", "Action", "RecordType", "RecordId", "RecordName", "IPAddress", "RequestId", "Changes")
            VALUES (@userId, @username, @action, @recordType, @recordId, @recordName, @address, @requestId, @changes::jsonb)
            """, new
        {
            userId = int.TryParse(person?.GetIdentifier(), CultureInfo.InvariantCulture, out var id) ? id : (int?)null,
            username = person?.Identity?.Name,
            action,
            recordType,
            recordId = Convert.ToString(recordId, CultureInfo.InvariantCulture),
            recordName,
            address = request?.Connection.RemoteIpAddress?.ToString(),
            requestId = request?.TraceIdentifier,
            changes = JsonSerializer.Serialize(list, JSON.Defaults.Strict),
        });
    }

    /// <summary>
    /// The columns of the table, without the key and without who saved it and when, which the entry says itself. Fields that are never
    /// sent out, such as a password hash, are never written here either.
    /// </summary>
    public static IEnumerable<Field> LoggedFields(IRow row)
    {
        ArgumentNullException.ThrowIfNull(row);
        var own = row is ILoggingRow log ? new[] { log.InsertDateField, log.InsertUserIdField, log.UpdateDateField, log.UpdateUserIdField } : [];
        return row.GetFields().Where(field => field.IsTableField() && !ReferenceEquals(field, row.IdField) && !own.Contains(field)
            && field.MinSelectLevel != SelectLevel.Never && Rule(field) is not { Value: false } and not { KeepValues: false });
    }

    /// <summary>Fields whose change is written without the values.</summary>
    public static IEnumerable<Field> SecretFields(IRow row) => row.GetFields().Where(field => Rule(field) is { Value: true, KeepValues: false });

    /// <summary>The name behind a key, such as the name of the category for its number.</summary>
    private static Field? TextOf(Field field) => field.TextualField is { Length: > 0 } name ? field.Fields.FindFieldByPropertyName(name) : null;

    private static AuditedAttribute? Rule(Field field) => field.CustomAttributes?.OfType<AuditedAttribute>().FirstOrDefault();

    private static (string Type, object? Value) ValueOf(Field field, IRow row)
    {
        var value = field.AsObject(row);
        if (row is IIsActiveRow active && ReferenceEquals(active.IsActiveField, field))
            return (FieldChange.YesNo, value is null ? null : Convert.ToInt16(value, CultureInfo.InvariantCulture) == 1);
        return field switch
        {
            BooleanField => (FieldChange.YesNo, value),
            DateTimeField date => (FieldChange.Date, value is DateTime time ? Iso(date, time) : null),
            DateOnlyField => (FieldChange.Date, value is DateOnly day ? day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : null),
            StringField => (FieldChange.Text, value is "" ? null : value),
            _ when value is null => (IsNumber(field) ? FieldChange.Number : FieldChange.Text, null),
            _ when IsNumber(field) => (FieldChange.Number, value),
            _ => (FieldChange.Text, Convert.ToString(value, CultureInfo.InvariantCulture)),
        };
    }

    private static bool IsNumber(Field field) => field is Int16Field or Int32Field or Int64Field or DecimalField or DoubleField or SingleField;

    /// <summary>A day stays a day. A moment is written in UTC with a Z, and without one when nobody said what its zone is.</summary>
    private static string Iso(DateTimeField field, DateTime time) => time.ToString(
        field.DateOnly ? "yyyy-MM-dd" : field.DateTimeKind == DateTimeKind.Unspecified ? "yyyy-MM-dd'T'HH:mm:ss.FFFFFF" : "yyyy-MM-dd'T'HH:mm:ss.FFFFFF'Z'",
        CultureInfo.InvariantCulture);
}
