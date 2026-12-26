using System.Reflection;

namespace Lozema.Admin.Audit;

public sealed record HiddenChange(string RecordType, string Field);

/// <summary>
/// A field with a right of its own, such as the cost of a product, stays behind that right in the audit log too: the entry says that it changed,
/// and not from what to what.
/// </summary>
public sealed class HiddenChanges(ITypeSource types)
{
    private readonly Lazy<IReadOnlyList<(HiddenChange What, string Right)>> guarded = new(() =>
        [.. types.GetTypesWithInterface(typeof(IRow)).Where(type => !type.IsAbstract && type.GetCustomAttribute<DataAuditLogAttribute>() is { Value: true })
            .Select(type => (IRow)Activator.CreateInstance(type)!)
            .SelectMany(row => AuditLog.LoggedFields(row).Where(field => !string.IsNullOrEmpty(field.ReadPermission))
                .Select(field => (new HiddenChange(row.GetFields().RowIdentifier, field.PropertyName ?? field.Name), field.ReadPermission!)))]);

    /// <summary>What somebody with these rights may not see.</summary>
    public IReadOnlyList<HiddenChange> From(IPermissionService permissions) => [.. guarded.Value.Where(one => !permissions.HasPermission(one.Right)).Select(one => one.What)];
}
