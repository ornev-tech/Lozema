namespace Lozema.Admin.Texts;

[NestedPermissionKeys, DisplayText("النصوص")]
public static class TextPermissions
{
    [DescriptionText("تعديل نصوص الواجهة")]
    public const string Translate = "Texts:Translate";
}

[NestedLocalTexts(Prefix = "Site.Texts.")]
public static class TextManagerTexts
{
    public static readonly LocalText Title = "لغات ونصوص الواجهة";
    public static readonly LocalText Show = "عرض";
    public static readonly LocalText ShowAll = "كل النصوص";
    public static readonly LocalText MissingAny = "النصوص الناقصة";
    public static readonly LocalText MissingArabic = "الناقصة في العربية";
    public static readonly LocalText MissingEnglish = "الناقصة في الإنجليزية";
    public static readonly LocalText SavedOnly = "النصوص المعدّلة";
    public static readonly LocalText ProgressArabic = "العربية: {0} من {1}";
    public static readonly LocalText ProgressEnglish = "الإنجليزية: {0} من {1}";
    public static readonly LocalText Missing = "ناقص";
    public static readonly LocalText MissingShown = "ناقص، وظهر في صفحة";
    public static readonly LocalText Changed = "معدّل";
    public static readonly LocalText EditHint = "انقر النص مرتين أو اضغط F2 لتعديله في مكانه.";
    public static readonly LocalText NoText = "لا يوجد نص";
    public static readonly LocalText ShippedHint = "النص الأصلي: {0} - اترك الحقل فارغًا للعودة إليه.";
    public static readonly LocalText MissingHint = "لا يوجد نص أصلي بهذه اللغة، لذلك تعرض الصفحات اللغة الأخرى.";
    public static readonly LocalText NoSuchText = "هذا النص غير موجود في التطبيق.";
    public static readonly LocalText TooLong = "النص أطول من {0} حرف.";
    public static readonly LocalText Placeholders = "يجب أن يحتوي النص على هذه الرموز كما هي: {0}";
    public static readonly LocalText NoPlaceholders = "لا يستخدم هذا النص رموزًا بين قوسين معقوفين.";
    public static readonly LocalText NoHtml = "لا يقبل النص من وسوم HTML إلا الموجود في النص الأصلي كما هو.";
}
