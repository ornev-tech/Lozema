using System.Reflection;
using Lozema.Admin.AddOns;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Audit;

/// <summary>What the entries mean in the language of the reader. An entry stores names of the code, which are the same in every language.</summary>
public sealed class AuditNames
{
    /// <summary>The name of each action.</summary>
    public required IReadOnlyDictionary<string, string> Actions { get; init; }
    public required IReadOnlyDictionary<string, AuditTypeNames> Types { get; init; }
    /// <summary>Fields that belong to no table, the same for every type.</summary>
    public required IReadOnlyDictionary<string, string> Fields { get; init; }
    public required IReadOnlyDictionary<string, string> Rights { get; init; }

    /// <summary>"Own:12" is one of many fields of the same kind, which have one name together. Any other field is its own kind.</summary>
    public static string KindOf(string field)
    {
        ArgumentNullException.ThrowIfNull(field);
        return field.Split(':')[0];
    }

    /// <summary>One changed field in one line, for a file: the name of the field, the value before and the value after.</summary>
    public string Describe(string recordType, FieldChange change)
    {
        ArgumentNullException.ThrowIfNull(change);
        var type = Types.GetValueOrDefault(recordType);
        var field = type?.Fields.GetValueOrDefault(change.Field) ?? Fields.GetValueOrDefault(KindOf(change.Field)) ?? change.Field;
        return change.Type == FieldChange.Secret ? field : $"{field}: {Shown(change.Old, change.OldText)} → {Shown(change.New, change.NewText)}";

        string Shown(object? value, string? text) => Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture) is { Length: > 0 } stored
            ? text ?? type?.Values.GetValueOrDefault(change.Field)?.GetValueOrDefault(stored) ?? Rights.GetValueOrDefault(stored) ?? stored : "—";
    }
}

public sealed class AuditTypeNames
{
    public required string Name { get; init; }
    public required IReadOnlyDictionary<string, string> Fields { get; init; }
    /// <summary>For a field with a fixed list of values: the name of each.</summary>
    public required Dictionary<string, IReadOnlyDictionary<string, string>> Values { get; init; }
}

public sealed class AuditNamesReader(ITypeSource types, IPermissionKeyLister rights, ITextLocalizer texts)
{
    // These have no entries for their changes, but the export of their list has one.
    private static readonly Type[] OnlyExported = [typeof(AuditEntryRow), typeof(Sales.RefundRow), typeof(Inventory.StockMovementRow)];

    /// <summary>The names in the language of this request.</summary>
    public AuditNames Read()
    {
        var names = types.GetTypesWithInterface(typeof(IRow))
            .Where(type => !type.IsAbstract && (OnlyExported.Contains(type) || type.GetCustomAttribute<DataAuditLogAttribute>() is { Value: true }))
            .Select(type => (IRow)Activator.CreateInstance(type)!)
            .Select(row => KeyValuePair.Create(row.GetFields().RowIdentifier, NamesOf(row)))
            // The tables of modules are not known to the framework, so they have no row type.
            .Append(new(AdminModuleHost.RecordType, new() { Name = AuditFieldTexts.Module.ToString(texts), Fields = new Dictionary<string, string>(), Values = new Dictionary<string, IReadOnlyDictionary<string, string>>() }))
            .ToDictionary();
        // A hold names a type of records by its key.
        names[AuditHoldRow.Fields.RowIdentifier].Values[nameof(AuditHoldRow.RecordType)] = names.ToDictionary(type => type.Key, type => type.Value.Name);
        return new()
        {
            Actions = TextsOf(typeof(AuditActionTexts)),
            Fields = TextsOf(typeof(AuditFieldTexts)),
            Rights = rights.ListPermissionKeys(includeRoles: false).ToDictionary(key => key, key => texts.TryGet("Permission." + key) ?? key),
            Types = names,
        };
    }

    private AuditTypeNames NamesOf(IRow row)
    {
        var fields = AuditLog.LoggedFields(row).Concat(AuditLog.SecretFields(row)).ToList();
        return new()
        {
            Name = texts.TryGet($"Db.{row.GetFields().LocalTextPrefix}.EntitySingular") ?? row.GetFields().RowIdentifier,
            Fields = fields.ToDictionary(field => field.PropertyName ?? field.Name, field => field.GetTitle(texts)),
            Values = fields.Where(field => field is IEnumTypeField { EnumType: not null })
                .ToDictionary(field => field.PropertyName ?? field.Name, field => (IReadOnlyDictionary<string, string>)EnumNames.Of(((IEnumTypeField)field).EnumType!, texts)),
        };
    }

    private Dictionary<string, string> TextsOf(Type group) => group.GetFields(BindingFlags.Public | BindingFlags.Static)
        .Where(field => field.FieldType == typeof(LocalText)).ToDictionary(field => field.Name, field => ((LocalText)field.GetValue(null)!).ToString(texts));
}
