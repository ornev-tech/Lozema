using Lozema.Admin.AddOns;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Dashboard;
using Lozema.Admin.Inventory;
using Lozema.Admin.Jobs;
using Lozema.Admin.Notices;
using Lozema.Admin.Reports;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Lozema.Admin.Tasks;
using Lozema.Admin.Texts;
using Lozema.AspNetCore;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.Host;

/// <param name="Section">The section it belongs to. Null for a page that is a section by itself.</param>
/// <param name="Permission">Who may open it. Null for everyone who is signed in.</param>
/// <param name="Words">Other words that people use for it, in both languages, for the quick search.</param>
/// <param name="Icon">A name of <see cref="Lozema.AspNetCore.LozemaIcons"/>.</param>
public sealed record MenuPage(LocalText? Section, LocalText Name, string Icon, string Address, string? Permission = null, string? Words = null);

/// <summary>The main button of a page, which stands in the header on a wide screen. The page hands it over in <c>ViewData["MainAction"]</c> and keeps a copy with <c>lz-in-content</c> for narrow ones.</summary>
public sealed record PageAction(string Address, string Icon, LocalText Name);

/// <param name="Id">Empty for a page that is a section by itself, such as the dashboard.</param>
public sealed record MenuSection(string Id, LocalText Name, string Icon, IReadOnlyList<MenuPage> Pages)
{
    /// <summary>Stands at the foot of the rail, above the notices.</summary>
    public const string Settings = "settings";
    public bool IsPage => Id.Length == 0;
}

/// <summary>The pages of the side menu. A page joins it in the pull request that builds the page, so nothing leads to an empty place.</summary>
public static class MainMenu
{
    /// <summary>Made on each call, for the same reason as <see cref="ModuleStates.All"/>.</summary>
    public static IReadOnlyList<MenuPage> All =>
    [
        new(null, DashboardTexts.Title, "chart", "~/dashboard", OrderPermissions.View + "|" + ProductPermissions.View, "تقارير إحصائيات أرقام مبيعات reports statistics figures sales overview الرئيسية home"),
        new(TaskTexts.Section, OverviewTexts.Title, "list", TaskPages.Overview, TaskPermissions.View, "ملخص المهام مشاريع مواعيد متأخرة summary due projects progress"),
        new(TaskTexts.Section, TaskTexts.Mine, "done", TaskPages.Mine, TaskPermissions.View, "مهام اليوم متأخرة واجبات عمل todo today overdue assigned work"),
        new(ShellTexts.Sales, ProductTexts.Title, "box", "~/products", ProductPermissions.View, "أصناف سلع مخزون بضاعة items goods stock catalog inventory"),
        new(ShellTexts.Sales, CategoryTexts.Title, "list", "~/categories", ProductPermissions.View, "تصنيفات أقسام مجموعات شجرة categories groups tree hierarchy"),
        new(ShellTexts.Sales, OrderTexts.Title, "cart", "~/orders", OrderPermissions.View, "مبيعات عملاء فواتير شحن sales customers purchases shipping"),
        new(ShellTexts.Sales, RefundTexts.List, "history", "~" + RefundsPage.Address, RefundsPage.Right, "مرتجعات استرجاع رد مبالغ مدفوعات تسويات refunds returns money back payments adjustments"),
        new(ShellTexts.Sales, ReportTexts.Title, "columns", "~/reports", OrderPermissions.View, "تحليل جدول محوري مقارنة analysis pivot table compare"),
        new(InventoryTexts.Stock, InventoryTexts.Movements, "list", "~/stock-movements", InventoryPermissions.View, "بضاعة جرد استلام نقل كميات stock ledger receive count transfer quantities"),
        new(InventoryTexts.Stock, InventoryTexts.Warehouses, "pin", "~/warehouses", InventoryPermissions.View, "مخازن فروع مواقع depots stores branches locations"),
        new(ShellTexts.Administration, PeopleTexts.People, "users", "~/people", AdministrationPermissions.Security, "أشخاص موظفون حسابات people staff accounts members"),
        new(ShellTexts.Administration, InvitationTexts.Title, "send", "~/invitations", AdministrationPermissions.Security, "دعوة انضمام مستخدم جديد invite join new user"),
        new(ShellTexts.Administration, PeopleTexts.Roles, "key", "~/roles", AdministrationPermissions.Security, "مجموعات صلاحية وصول permissions groups access"),
        new(ShellTexts.Administration, JobTexts.Title, "refresh", "~/jobs", JobPermissions.View, "عمليات مجدولة خلفية scheduled background tasks"),
        new(ShellTexts.Administration, AddOnTexts.Title, "plus", "~/modules", AddOnPermissions.Manage, "إضافات حزم تثبيت add-ons plugins extensions packages install"),
        new(ShellTexts.Administration, ModuleStates.Title, "check", "~" + ModuleStates.Address, SettingsPermissions.System, "جاهزة قيد البناء مكتملة ready incomplete progress state"),
        new(ShellTexts.Administration, AuditTexts.Title, "history", "~/audit", AuditPermissions.Read, "سجل النشاط التغييرات الأحداث المراجعة activity history changes events log"),
        new(ShellTexts.Settings, SystemSettingsTexts.Title, "gear", "~/settings", SettingsPermissions.System, "خيارات ضبط أمان options configuration preferences security"),
        new(ShellTexts.Settings, CompanyTexts.Title, "info", "~/settings/company", SettingsPermissions.System, "اسم الشركة مؤسسة تواصل عملة company name contact currency organization"),
        new(ShellTexts.Settings, TextManagerTexts.Title, "globe", "~/texts", TextPermissions.Translate, "ترجمة كلمات translations words localization"),
        new(ShellTexts.Settings, MailTexts.Title, "mail", "~/settings/mail", SettingsPermissions.System, "رسائل صادرة خادم smtp email outbox server"),
        new(ShellTexts.Settings, CustomerNoticeTexts.Title, "send", "~/settings/customer-notices", SettingsPermissions.System, "رسائل العميل تأكيد الطلب شحن قوالب customer messages templates order confirmation shipping email"),
        new(ShellTexts.MyAccount, AccountTexts.Profile, "user", "~/account/profile"),
        new(ShellTexts.MyAccount, NoticeTexts.Title, "bell", "~" + NoticePages.Address, Words: "إشعارات تنبيهات notifications alerts inbox"),
        new(ShellTexts.MyAccount, SettingsTexts.Appearance, "palette", "~/account/appearance", Words: "سمة ألوان داكن ثيم theme colors dark density"),
        new(ShellTexts.MyAccount, AccountTexts.Sessions, "clock", "~/account/sessions", Words: "جلسات خروج sessions sign out devices"),
        new(ShellTexts.MyAccount, SecondFactorTexts.Title, "shield", "~/account/second-factor", Words: "رمز المصادقة 2FA two factor authenticator code"),
        new(ShellTexts.MyAccount, AccountTexts.ChangePassword, "lock", "~/account/password", Words: "كلمة السر password secret"),
    ];

    /// <summary>The lines of the modules that run, in a group of their own above the administration.</summary>
    public static IEnumerable<MenuPage> OfModules(ModuleRuntime modules)
    {
        ArgumentNullException.ThrowIfNull(modules);
        return modules.Current.Running.Values.OrderBy(module => module.Manifest.Id, StringComparer.Ordinal).SelectMany(module => module.Manifest.Menu.Select(line => new MenuPage(
            ShellTexts.Modules, new LocalText(ModuleNames.MenuKey(module.Manifest, line)), LozemaIcons.Has(line.Icon) || LozemaIcons.IsDrawing(line.Icon) ? line.Icon : "box",
            $"~/m/{module.Manifest.Id}{(line.Page.Length == 0 ? "" : "/")}{line.Page}", line.Right is null ? null : ModulePermissionKeys.ThatGive(module.Manifest, line.Right))));
    }

    /// <summary>
    /// The sections in the order of their icons, each with the pages that this person may open. The rail holds an icon for every section, and
    /// pressing it shows the pages of that section only. A new section needs its icon here; a page needs only its line above.
    /// </summary>
    public static IReadOnlyList<MenuSection> For(IPermissionService permissions, ModuleRuntime modules, IWebHostEnvironment environment)
    {
        ArgumentNullException.ThrowIfNull(permissions);
        var pages = All.Concat(ComponentLibrary.Pages(environment)).Concat(OfModules(modules))
            .Where(page => page.Permission is null || permissions.HasPermission(page.Permission)).ToLookup(page => page.Section);
        return
        [
            // A page without a section is one by itself. Its icon opens it at the full width.
            .. pages[null].Select(page => new MenuSection("", page.Name, page.Icon, [page])),
            .. new MenuSection[]
            {
                new("library", LibraryTexts.Section, "book", [.. pages[LibraryTexts.Section]]),
                new("tasks", TaskTexts.Section, "done", [.. pages[TaskTexts.Section]]),
                new("sales", ShellTexts.Sales, "cart", [.. pages[ShellTexts.Sales]]),
                new("stock", InventoryTexts.Stock, "box", [.. pages[InventoryTexts.Stock]]),
                new("modules", ShellTexts.Modules, "cards", [.. pages[ShellTexts.Modules]]),
                new("administration", ShellTexts.Administration, "users", [.. pages[ShellTexts.Administration]]),
                new(MenuSection.Settings, ShellTexts.Settings, "gear", [.. pages[ShellTexts.Settings], .. pages[ShellTexts.MyAccount]]),
            }.Where(section => section.Pages.Count > 0),
        ];
    }

    /// <summary>The page to mark at this address. A page without a line of its own marks the nearest one above it, such as the list of its record.</summary>
    /// <param name="full">Turns the address of a page into the one that the browser shows.</param>
    public static MenuPage? Marked(IEnumerable<MenuSection> sections, string here, Func<string, string> full) =>
        sections.SelectMany(section => section.Pages).Where(page => IsAt(full(page.Address), here) || here.StartsWith(full(page.Address) + "/", StringComparison.OrdinalIgnoreCase))
            .MaxBy(page => page.Address.Length);

    public static bool IsAt(string address, string here)
    {
        ArgumentNullException.ThrowIfNull(address);
        ArgumentNullException.ThrowIfNull(here);
        return string.Equals(address.TrimEnd('/'), here.TrimEnd('/'), StringComparison.OrdinalIgnoreCase);
    }
}
