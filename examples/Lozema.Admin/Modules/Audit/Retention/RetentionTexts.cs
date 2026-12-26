namespace Lozema.Admin.Audit;

/// <summary>The words of the page about how long the audit log is kept. The page reads them as <c>Site.Retention.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Retention.")]
public static class RetentionTexts
{
    public static readonly LocalText Title = "حفظ سجل التدقيق";
    public static readonly LocalText Help = "لا يُحذف أي سجل الآن. مدة الحفظ تحدد فقط السجلات التي انتهت مدتها.";
    public static readonly LocalText Back = "سجل التدقيق";
    public static readonly LocalText Period = "مدة الحفظ";
    public static readonly LocalText PeriodHelp = "تُحسب من وقت كل سجل. يُسجَّل كل تغيير لها في سجل التدقيق.";
    public static readonly LocalText OneYear = "سنة";
    public static readonly LocalText TwoYears = "سنتان";
    public static readonly LocalText Years = "{0} سنوات";
    public static readonly LocalText Save = "حفظ المدة";
    public static readonly LocalText Saved = "حُفظت المدة.";
    public static readonly LocalText Stored = "السجلات المحفوظة";
    public static readonly LocalText Recent = "آخر 12 شهرًا";
    public static readonly LocalText Archived = "في الأرشيف";
    public static readonly LocalText Oldest = "أقدم سجل";
    public static readonly LocalText Ended = "انتهت مدتها";
    public static readonly LocalText Held = "انتهت مدتها وحذفها معلّق";
    public static readonly LocalText Holds = "تعليقات الحذف";
    public static readonly LocalText HoldsHelp = "التعليق يُبقي السجلات التي يشملها بعد انتهاء مدتها، حتى يُرفع.";
    public static readonly LocalText NoHolds = "لا يوجد أي تعليق.";
    public static readonly LocalText Place = "تعليق جديد";
    public static readonly LocalText PlaceNow = "تعليق الحذف";
    public static readonly LocalText Placed = "عُلّق الحذف.";
    public static readonly LocalText ScopeHelp = "اترك ما لا تحتاجه فارغًا. التعليق الذي فيه سبب فقط يشمل السجل كله.";
    public static readonly LocalText Reason = "السبب";
    public static readonly LocalText AnyType = "كل الأنواع";
    public static readonly LocalText AnyPerson = "كل المستخدمين";
    public static readonly LocalText PersonHint = "السجلات التي أحدثها هذا المستخدم";
    public static readonly LocalText WholeLog = "السجل كله";
    public static readonly LocalText ByPerson = "تغييرات {0}";
    public static readonly LocalText Since = "من {0}";
    public static readonly LocalText Until = "حتى {0}";
    public static readonly LocalText PlacedBy = "علّقه {0} في {1}";
    public static readonly LocalText ReleasedBy = "رفعه {0} في {1}";
    public static readonly LocalText InForce = "ساري";
    public static readonly LocalText Released = "مرفوع";
    public static readonly LocalText Release = "رفع التعليق";
    public static readonly LocalText ReleaseHelp = "بعد رفعه لا يمكن إرجاعه، ويمكن إضافة تعليق جديد. لا يُحذف أي سجل بسبب ذلك.";
    public static readonly LocalText ReleaseDone = "رُفع التعليق.";
    public static readonly LocalText Cancel = "إلغاء";
    public static readonly LocalText ReasonNeeded = "اكتب السبب، في 500 حرف على الأكثر.";
    public static readonly LocalText RecordNeedsType = "اختر نوع السجل مع رقمه.";
    public static readonly LocalText PeriodEndsFirst = "يجب أن تنتهي الفترة بعد بدايتها.";
    public static readonly LocalText Job = "أرشفة سجل التدقيق";
    public static readonly LocalText JobAbout = "تنقل السجلات الأقدم من 12 شهرًا إلى الأرشيف. لا تحذف أي سجل.";
    public static readonly LocalText JobResult = "السجلات المنقولة: {0}";
    public static readonly LocalText HoldGone = "رُفع هذا التعليق من قبل، أو لم يوجد.";
}
