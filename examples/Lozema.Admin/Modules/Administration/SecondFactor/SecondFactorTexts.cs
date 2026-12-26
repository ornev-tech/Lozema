namespace Lozema.Admin.Administration;

[NestedLocalTexts(Prefix = "Site.SecondFactor.")]
public static class SecondFactorTexts
{
    public static readonly LocalText Title = "التحقق بخطوتين";
    public static readonly LocalText SecondStep = "الخطوة الثانية";
    public static readonly LocalText SecondStepHelp = "اكتب الرمز الظاهر في تطبيق المصادقة، أو أحد رموز الاسترداد.";
    public static readonly LocalText Code = "الرمز";
    public static readonly LocalText OtherAccount = "الدخول بحساب آخر";
    public static readonly LocalText WrongCode = "الرمز غير صحيح أو سبق استخدامه. انتظر الرمز التالي وحاول مرة أخرى.";
    public static readonly LocalText WrongAppCode = "الرمز غير صحيح. اكتب الرمز التالي الذي يظهر في التطبيق.";
    public static readonly LocalText IsOff = "التحقق بخطوتين متوقف. عند تشغيله يُطلب رمز من تطبيق على هاتفك بعد كلمة المرور.";
    public static readonly LocalText IsOn = "التحقق بخطوتين مفعّل.";
    public static readonly LocalText CodesLeft = "رموز الاسترداد المتبقية:";
    public static readonly LocalText Begin = "بدء الإعداد";
    public static readonly LocalText AddKey = "امسح الصورة بتطبيق المصادقة على هاتفك، أو اكتب المفتاح فيه، ثم أدخل الرمز الذي يظهر.";
    public static readonly LocalText Picture = "رمز QR يحمل المفتاح المكتوب بجانبه";
    public static readonly LocalText Key = "المفتاح";
    public static readonly LocalText OpenApp = "فتح تطبيق المصادقة على هذا الجهاز";
    public static readonly LocalText AppCode = "الرمز من التطبيق";
    public static readonly LocalText TurnOn = "تفعيل التحقق بخطوتين";
    public static readonly LocalText TurnOff = "إيقاف التحقق بخطوتين";
    public static readonly LocalText NewCodes = "إنشاء رموز استرداد جديدة";
    public static readonly LocalText SaveCodes = "احفظ هذه الرموز الآن في مكان آمن. لن تظهر مرة أخرى، وكل رمز يعمل مرة واحدة إذا لم يكن هاتفك معك.";
    public static readonly LocalText CopyCodes = "نسخ الرموز";
    public static readonly LocalText Copied = "نُسخت الرموز";
    public static readonly LocalText CodesSaved = "حفظت الرموز";
}
