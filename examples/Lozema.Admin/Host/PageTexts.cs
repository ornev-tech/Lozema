using Serenity.Web;

namespace Lozema.Admin.Host;

/// <summary>
/// The texts that go to the browser. Every page loads them, so the groups that only the server writes stay out. A group belongs on
/// this list as long as no script names it; a test compares both. The framework has no setting for it, because it always adds its
/// own choice to the package "Site", so this stands where it asks which texts a person may see. The rights in "LocalTextPermissions"
/// are asked as well: without them everybody would read the names of all tables, fields and rights before signing in.
/// </summary>
public sealed class PageTexts(LocalTextPermissionFilter rights) : ILocalTextPermissionFilter
{
    public static readonly IReadOnlyList<string> OnlyOnTheServer =
    [
        "Access", "Account", "AddOnObstacles", "ApprovalRules", "AuditActions", "AuditFields", "Company", "Library", "Mail", "Modules", "NoticeKinds", "Notices", "ProjectRules",
        "SecondFactor", "SystemSettings", "TaskApprovalRules", "TaskAutomation", "TaskCommentRules", "TaskFieldRules", "TaskNoticeKinds", "TaskNoticeRules",
        "TaskQuick", "TaskRuleTemplates", "TaskRules", "TaskSearch", "TaskSettingRules", "TaskViews", "TemplateRules", "UsageReport",
    ];

    private static readonly HashSet<string> Left = new(OnlyOnTheServer, StringComparer.OrdinalIgnoreCase);

    /// <summary>The list is the same for everyone, so the texts of two people differ only by their rights.</summary>
    public string GetCacheSuffix() => rights.GetCacheSuffix();

    public Func<string, bool> GetKeyFilter()
    {
        var allowed = rights.GetKeyFilter();
        return key => IsForScripts(key) && (allowed is null || allowed(key));
    }

    private static bool IsForScripts(string key) =>
        key.Split('.', 3) is not [var part, var group, _] || !part.Equals("Site", StringComparison.OrdinalIgnoreCase) || !Left.Contains(group);
}
