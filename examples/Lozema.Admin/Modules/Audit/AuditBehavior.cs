namespace Lozema.Admin.Audit;

/// <summary>
/// Adds the audit log to every save and delete handler whose row has <see cref="DataAuditLogAttribute"/>. It reads the record from the
/// database before and after, so the entry holds what was stored and not what was asked for.
/// </summary>
public sealed class AuditBehavior(AuditLog log) : BaseSaveDeleteBehavior, IImplicitBehavior
{
    private const string Before = "Lozema.Audit.Before";

    public bool ActivateFor(IRow row) => row is IIdRow && row.GetType().GetCustomAttributes(typeof(DataAuditLogAttribute), true) is [DataAuditLogAttribute { Value: true }];

    public override void OnBeforeSave(ISaveRequestHandler handler)
    {
        ArgumentNullException.ThrowIfNull(handler);
        if (handler.IsUpdate)
            handler.StateBag[Before] = AuditLog.Read(handler.Connection, handler.Row, handler.Old.GetIdField().AsObject(handler.Old)!);
    }

    public override void OnAudit(ISaveRequestHandler handler)
    {
        ArgumentNullException.ThrowIfNull(handler);
        var before = handler.StateBag.TryGetValue(Before, out var read) ? (IRow?)read : null;
        var after = AuditLog.Read(handler.Connection, handler.Row, handler.Response.EntityId!)!;
        var changes = AuditLog.Compare(before, after);
        if (handler.IsUpdate)
            changes = changes.Concat(AuditLog.SecretFields(handler.Row).Where(field => field.AsObject(handler.Row) is not (null or ""))
                .Select(field => new FieldChange { Field = field.PropertyName ?? field.Name, Type = FieldChange.Secret }));
        log.Write(handler.Connection, handler.IsCreate ? AuditActions.Insert : AuditActions.Update, after, changes);
    }

    public override void OnBeforeDelete(IDeleteRequestHandler handler)
    {
        ArgumentNullException.ThrowIfNull(handler);
        handler.StateBag[Before] = AuditLog.Read(handler.Connection, handler.Row, handler.Row.GetIdField().AsObject(handler.Row)!);
    }

    public override void OnAudit(IDeleteRequestHandler handler)
    {
        ArgumentNullException.ThrowIfNull(handler);
        if (handler.StateBag[Before] is IRow before)
            log.Write(handler.Connection, AuditActions.Delete, before, AuditLog.Compare(before, null));
    }
}
