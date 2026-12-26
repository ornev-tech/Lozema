using System.Reflection;

namespace Lozema.Admin.Host.Services;

public static class EnumNames
{
    /// <summary>The stored values of a fixed list, each with its name in the language of the reader, in the order of the code.</summary>
    public static Dictionary<string, string> Of(Type list, ITextLocalizer texts)
    {
        ArgumentNullException.ThrowIfNull(list);
        var key = list.GetCustomAttribute<EnumKeyAttribute>()?.Value ?? list.FullName;
        return list.GetFields(BindingFlags.Public | BindingFlags.Static).Where(value => value.IsLiteral && value.FieldType == typeof(string))
            .ToDictionary(value => (string)value.GetRawConstantValue()!, value => texts.TryGet($"Enums.{key}.{value.Name}") ?? value.Name);
    }
}
