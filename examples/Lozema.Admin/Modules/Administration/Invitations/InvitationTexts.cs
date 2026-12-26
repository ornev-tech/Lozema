namespace Lozema.Admin.Administration;

/// <summary>The words of the list of invitations, of the letter and of the page that a link opens. The list reads them as <c>Site.Invitations.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Invitations.")]
public static class InvitationTexts
{
    public static readonly LocalText Title = "الدعوات";
    public static readonly LocalText Search = "بحث";
    public static readonly LocalText SearchHint = "الاسم أو البريد";
    public static readonly LocalText Invite = "دعوة مستخدم";
    public static readonly LocalText InviteHelp = "يختار المدعو اسم المستخدم وكلمة المرور بنفسه. تصلح الدعوة 7 أيام ولمرة واحدة.";
    public static readonly LocalText Send = "إنشاء الدعوة";
    public static readonly LocalText AllStates = "كل الحالات";
    public static readonly LocalText Pending = "بانتظار القبول";
    public static readonly LocalText Expired = "انتهت مدتها";
    public static readonly LocalText Accepted = "قُبلت";
    public static readonly LocalText Withdrawn = "سُحبت";
    public static readonly LocalText LetterWaiting = "في الانتظار";
    public static readonly LocalText LetterSent = "أُرسلت";
    public static readonly LocalText LetterFailed = "لم تُرسل";
    public static readonly LocalText LetterCancelled = "أُلغيت";
    public static readonly LocalText LetterExpired = "لم تُرسل في وقتها";
    public static readonly LocalText Arabic = "العربية";
    public static readonly LocalText English = "الإنجليزية";
    public static readonly LocalText Resend = "إعادة الإرسال برابط جديد";
    public static readonly LocalText ResendHelp = "عند إعادة الإرسال يتوقف الرابط السابق، وتبدأ مدة جديدة من 7 أيام.";
    public static readonly LocalText Withdraw = "سحب الدعوة";
    public static readonly LocalText WithdrawQuestion = "سحب دعوة {0}؟";
    public static readonly LocalText WithdrawMeaning = "يتوقف رابطها فورًا. يمكنك دعوته من جديد لاحقًا.";
    public static readonly LocalText Keep = "إبقاء الدعوة";
    public static readonly LocalText IsWithdrawn = "سُحبت الدعوة.";
    public static readonly LocalText LinkReady = "الدعوة جاهزة";
    public static readonly LocalText Link = "رابط الدعوة";
    public static readonly LocalText LinkOnce = "انسخ الرابط الآن إن أردت إرساله بنفسك، فلن يُعرض مرة أخرى. أرسله إلى المدعو وحده، لأن من يفتحه ينشئ الحساب.";
    public static readonly LocalText LetterIsLeaving = "سيصل الرابط بالبريد إلى {0} خلال دقائق.";
    public static readonly LocalText LetterCannotLeave = "إرسال البريد غير مفعّل، فلن تصل رسالة إلى {0} الآن. أرسل الرابط بنفسك.";
    public static readonly LocalText Copy = "نسخ الرابط";
    public static readonly LocalText Done = "تم";
    public static readonly LocalText NameNeeded = "أدخل الاسم.";
    public static readonly LocalText EmailNeeded = "أدخل بريدًا صحيحًا مثل name@example.com.";
    public static readonly LocalText InvitedAlready = "لهذا البريد دعوة مفتوحة. أعد إرسالها أو اسحبها أولًا.";
    public static readonly LocalText NotOpen = "لم تعد هذه الدعوة مفتوحة.";
    public static readonly LocalText NotFound = "الدعوة غير موجودة.";

    public static readonly LocalText LetterSubject = "دعوة إلى {0}";
    public static readonly LocalText LetterHello = "مرحبًا {0}،";
    public static readonly LocalText LetterBody = "دعاك {0} إلى إنشاء حساب في {1}. افتح الرابط واختر اسم المستخدم وكلمة المرور.";
    public static readonly LocalText LetterLink = "إنشاء الحساب";
    public static readonly LocalText LetterEnd = "يعمل الرابط مرة واحدة حتى {0} بالتوقيت العالمي. إذا لم تكن تنتظر هذه الدعوة فتجاهل الرسالة.";

    public static readonly LocalText AcceptTitle = "إنشاء حسابك";
    public static readonly LocalText AcceptHelp = "دُعيت بالبريد:";
    public static readonly LocalText AcceptUsernameHelp = "حروف لاتينية وأرقام، ويبدأ بحرف. تدخل به كل مرة.";
    public static readonly LocalText AcceptPasswordHelp = "12 حرفًا أو أكثر.";
    public static readonly LocalText AcceptPassword = "كلمة المرور";
    public static readonly LocalText AcceptRepeat = "تكرار كلمة المرور";
    public static readonly LocalText AcceptButton = "إنشاء الحساب والدخول";
    public static readonly LocalText PasswordsDiffer = "كلمتا المرور غير متطابقتين.";
    public static readonly LocalText NoSuchLink = "لا يعمل رابط الدعوة هذا. ربما استُخدم أو انتهت مدته أو أُرسل رابط أحدث منه. اطلب دعوة جديدة ممن دعاك.";
    public static readonly LocalText SignedInAlready = "أنت مسجل الدخول الآن. سجّل الخروج أولًا، ثم افتح رابط الدعوة من جديد.";
}
