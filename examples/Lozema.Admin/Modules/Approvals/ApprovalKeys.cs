using Lozema.Admin.Notices;

namespace Lozema.Admin.Approvals;

/// <summary>Of a whole approval. A single decision is never withdrawn.</summary>
[EnumKey("Approvals.State")]
public abstract class ApprovalState : StringEnum
{
    [DescriptionText("بانتظار الموافقة")]
    public const string Waiting = "waiting";
    [DescriptionText("تمت الموافقة")]
    public const string Approved = "approved";
    [DescriptionText("مرفوض")]
    public const string Rejected = "rejected";
    [DescriptionText("مطلوب تعديل")]
    public const string Changes = "changes";
    [DescriptionText("سُحب الطلب")]
    public const string Withdrawn = "withdrawn";
}

/// <summary>Texts that the server says about approvals.</summary>
[NestedLocalTexts(Prefix = "Site.ApprovalRules.")]
public static class ApprovalTexts
{
    public const string Asked = "ApprovalAsked", Decided = "ApprovalDecided", Rejected = "ApprovalRejected", Changes = "ApprovalChanges";

    public static readonly LocalText AskedName = "طلب موافقتي";
    public static readonly LocalText AskedText = "ينتظر موافقتك بطلب من {1}: {0}";
    public static readonly LocalText DecidedName = "الموافقة على ما طلبت";
    public static readonly LocalText DecidedText = "تمت الموافقة على: {0}";
    public static readonly LocalText RejectedName = "رفض ما طلبت الموافقة عليه";
    public static readonly LocalText RejectedText = "رفض {1} الموافقة على: {0}";
    public static readonly LocalText ChangesName = "طلب تعديل قبل الموافقة";
    public static readonly LocalText ChangesText = "طلب {1} تعديلًا قبل الموافقة على: {0}";

    public static readonly LocalText NoAccess = "ليس لديك صلاحية للموافقات.";
    public static readonly LocalText NoSuchApproval = "طلب الموافقة غير موجود، أو لا يمكنك رؤيته.";
    public static readonly LocalText NoRight = "لا يمكنك طلب الموافقة على هذا العنصر.";
    public static readonly LocalText AlreadyAsked = "يوجد طلب موافقة لم يُبَت فيه بعد. اسحبه أولًا لطلب موافقة أخرى.";
    public static readonly LocalText AlreadyEnded = "انتهى هذا الطلب، فلا يمكن تغييره.";
    public static readonly LocalText AlreadyDecided = "سبق اتخاذ هذا القرار.";
    public static readonly LocalText NotYourTurn = "لم يحن دور هذا القرار بعد.";
    public static readonly LocalText NotYours = "هذا القرار ليس لك.";
    public static readonly LocalText PeopleNeeded = "اختر من يوافق، من شخص إلى {0}، وكل شخص مرة واحدة.";
    public static readonly LocalText CannotApprove = "{0} لا يملك صلاحية الموافقة.";
    public static readonly LocalText OwnWork = "{0} طلب الموافقة أو نفّذ العمل، وقاعدة المنشأة تمنعه من الموافقة عليه.";
    public static readonly LocalText SamePerson = "وافقت من قبل على هذا الطلب، وقاعدة المنشأة تطلب شخصًا آخر لكل قرار.";
    public static readonly LocalText CommentNeeded = "اكتب السبب.";
    public static readonly LocalText TooLong = "{0} حرف بحد أقصى.";
    public static readonly LocalText WrongDays = "اختر شخصًا آخر، ومدة لا تنتهي قبل اليوم ولا تزيد على سنة.";
    public static readonly LocalText TooManyStandIns = "{0} فترات نيابة بحد أقصى.";
    public static readonly LocalText Overlap = "توجد نيابة أخرى في هذه الأيام.";

    /// <param name="right">What everybody has who can ask for an approval or be asked. Others are not offered these notices.</param>
    public static IReadOnlyList<NoticeKind> NoticesFor(string right) =>
    [
        new(Asked, AskedName, AskedText, "check", right),
        new(Decided, DecidedName, DecidedText, "check", right),
        new(Rejected, RejectedName, RejectedText, "alert", right),
        new(Changes, ChangesName, ChangesText, "refresh", right),
    ];
}
