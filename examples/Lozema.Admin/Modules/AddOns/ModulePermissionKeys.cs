using Lozema.Admin.Host.Identity;
using Lozema.Modules;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.AddOns;

[NestedPermissionKeys, DisplayText("إدارة الوحدات")]
public static class AddOnPermissions
{
    /// <summary>A module that is installed can do everything that the application can, so this is as much as the administrator role.</summary>
    [DescriptionText("تثبيت الوحدات وتشغيلها وحذفها. الوحدة المثبتة تستطيع كل ما يستطيعه التطبيق.")]
    public const string Manage = "Modules:Manage";
}

/// <summary>The rights of the application, and those of the installed modules, also of one that is switched off for a while.</summary>
public sealed class ModulePermissionKeys(PermissionKeyLister own, ModuleRuntime modules) : IPermissionKeyLister
{
    public IEnumerable<string> ListPermissionKeys(bool includeRoles) =>
        own.ListPermissionKeys(includeRoles).Union(modules.Current.Installed.SelectMany(module => module.Rights.Select(right => module.RightName(right.Key))));

    /// <summary>For the menu: this right, or any right that implies it.</summary>
    public static string ThatGive(ModuleManifest module, string right)
    {
        ArgumentNullException.ThrowIfNull(module);
        var found = new List<string> { right };
        for (var i = 0; i < found.Count; i++)
            found.AddRange(module.Rights.Where(one => (one.Implies ?? []).Contains(found[i]) && !found.Contains(one.Key)).Select(one => one.Key));
        return string.Join('|', found.Select(module.RightName));
    }

    /// <summary>The rights that a person has in a module, with those that they imply.</summary>
    public static IReadOnlyList<string> Of(ModuleManifest module, IPermissionService permissions)
    {
        ArgumentNullException.ThrowIfNull(module);
        return module.RightsWith([.. module.Rights.Select(right => right.Key).Where(key => permissions.HasPermission(module.RightName(key)))]);
    }
}
