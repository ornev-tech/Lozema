namespace Lozema.Admin.Tasks;

/// <summary>What the server says about projects, folders and copies. The first texts of projects are in <see cref="TaskRuleTexts"/>.</summary>
[NestedLocalTexts(Prefix = "Site.ProjectRules.")]
public static class ProjectRuleTexts
{
    public static readonly LocalText NoSuchFolder = "المجلد غير موجود.";
    public static readonly LocalText WrongOrder = "تغيّرت المجلدات. أعد تحميل الصفحة ثم رتّبها.";
    public static readonly LocalText TooManyTasks = "في المشروع أكثر من {0} مهمة، فلا يمكن نسخه مع مهامه. انسخه من دونها.";
}
