using Lozema.Admin.AddOns;
using Lozema.Admin.Administration;
using Lozema.Admin.Approvals;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Lozema.Admin.Tasks;

namespace Lozema.Admin.Notices;

/// <param name="Key">Stored with each notice, so it never changes.</param>
/// <param name="Name">The event, for the page where a person chooses.</param>
/// <param name="Text">The sentence, with <c>{0}</c> for the values.</param>
/// <param name="Icon">A name of <see cref="Lozema.AspNetCore.LozemaIcons"/>.</param>
/// <param name="Right">Who may get and read it. Null for everyone who is signed in.</param>
/// <param name="CanEmail">False when the notice is about email itself.</param>
public sealed record NoticeKind(string Key, LocalText Name, LocalText Text, string Icon, string? Right = null, bool CanEmail = true);

/// <summary>Every kind of notice. A module adds its line here in the pull request that begins to send it, so nobody can choose something that never comes.</summary>
[NestedLocalTexts(Prefix = "Site.NoticeKinds.")]
public static class NoticeKinds
{
    public const string AccessChanged = "AccessChanged", SessionsEnded = "SessionsEnded", InvitationAccepted = "InvitationAccepted", MailFailed = "MailFailed", StockLow = "StockLow", UpdateAvailable = "UpdateAvailable", UpdateFailed = "UpdateFailed", RefundRequested = "RefundRequested";

    public static readonly LocalText AccessChangedName = "تغيّر أدواري أو صلاحياتي";
    public static readonly LocalText AccessChangedText = "تغيّرت أدوارك أو صلاحياتك بواسطة {0}";
    public static readonly LocalText SessionsEndedName = "إنهاء مسؤول لجلساتي";
    public static readonly LocalText SessionsEndedText = "أُنهيت جلسة لك بواسطة {0}";
    public static readonly LocalText InvitationAcceptedName = "قبول دعوة أرسلتها";
    public static readonly LocalText InvitationAcceptedText = "قُبلت دعوتك إلى {0} وأُنشئ الحساب";
    public static readonly LocalText MailFailedName = "تعذر إرسال بريد";
    public static readonly LocalText MailFailedText = "تعذر إرسال بريد إلى {0}";

    public static readonly LocalText StockLowName = "وصول منتج إلى حد التنبيه";
    public static readonly LocalText StockLowText = "وصل {0} ({1}) إلى حد التنبيه: المتاح {2} والحد {3}";

    public static readonly LocalText RefundRequestedName = "طلب استرداد ينتظر الموافقة";
    public static readonly LocalText RefundRequestedText = "يحتاج استرداد {0} للطلب {1} إلى موافقة مالية";

    public static readonly LocalText UpdateAvailableName = "توفر إصدار أحدث";
    public static readonly LocalText UpdateAvailableText = "يتوفر إصدار أحدث من {0}: {1}";
    public static readonly LocalText UpdateFailedName = "فشل تحديث تلقائي";
    public static readonly LocalText UpdateFailedText = "فشل التحديث التلقائي للوحدة {0} إلى الإصدار {1}، وبقي الإصدار السابق";

    /// <summary>Made on each call, because the framework puts the translated texts into the fields above after they were first set.</summary>
    public static IReadOnlyList<NoticeKind> All =>
    [
        new(AccessChanged, AccessChangedName, AccessChangedText, "key"),
        new(SessionsEnded, SessionsEndedName, SessionsEndedText, "shield"),
        new(InvitationAccepted, InvitationAcceptedName, InvitationAcceptedText, "send", AdministrationPermissions.Security),
        new(MailFailed, MailFailedName, MailFailedText, "mail", SettingsPermissions.System, CanEmail: false),
        new(StockLow, StockLowName, StockLowText, "box", ProductPermissions.Stock),
        new(RefundRequested, RefundRequestedName, RefundRequestedText, "cart", OrderPermissions.ApproveRefunds),
        new(UpdateAvailable, UpdateAvailableName, UpdateAvailableText, "download", AddOnPermissions.Manage),
        new(UpdateFailed, UpdateFailedName, UpdateFailedText, "alert", AddOnPermissions.Manage),
        .. TaskNoticeKinds.All,
        .. ApprovalTexts.NoticesFor(TaskPermissions.View),
    ];
}

[NestedLocalTexts(Prefix = "Site.Notices.")]
public static class NoticeTexts
{
    public static readonly LocalText Title = "الإشعارات";
    public static readonly LocalText New = "الجديد:";
    public static readonly LocalText Unread = "غير مقروء";
    public static readonly LocalText ReadAll = "تحديد الكل كمقروء";
    public static readonly LocalText Every = "كل الإشعارات";
    public static readonly LocalText None = "لا توجد إشعارات.";
    public static readonly LocalText Loading = "جارٍ التحميل…";
    public static readonly LocalText NotLoaded = "تعذر عرض الإشعارات. أغلق القائمة وافتحها من جديد.";
    public static readonly LocalText Kept = "تُحفظ 90 يومًا.";
    public static readonly LocalText Older = "عرض الأقدم";
    public static readonly LocalText Choose = "اختيار الإشعارات";
    public static readonly LocalText ChooseHelp = "تخصك وحدك. الافتراضي: داخل النظام فقط.";
    public static readonly LocalText Event = "الحدث";
    public static readonly LocalText InApp = "داخل النظام";
    public static readonly LocalText ByEmail = "البريد";
    public static readonly LocalText NoAddress = "لا يصلك بريد، لأن حسابك بلا بريد إلكتروني.";
    public static readonly LocalText MailIsOff = "إرسال البريد متوقف في النظام، فلا يصل بريد إلى أن يفعّله مدير النظام.";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText Saved = "حُفظ اختيارك.";
    public static readonly LocalText Open = "فتح في Lozema";
    public static readonly LocalText Several = "إشعارات جديدة: {0}";
}
