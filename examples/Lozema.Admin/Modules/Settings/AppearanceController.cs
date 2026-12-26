using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

/// <summary>The page where a person chooses how the application looks. Each choice is a form of its own and is saved alone.</summary>
[Route("account/appearance"), Authorize]
public sealed class AppearanceController(Preferences preferences) : Controller
{
    [HttpGet("")]
    public IActionResult Index() => View("~/Modules/Settings/Appearance.cshtml", preferences.ShownTo(User));

    [HttpPost(""), ValidateAntiForgeryToken]
    public IActionResult Save([FromForm] PreferenceChoices choices)
    {
        preferences.Save(User, choices);
        return LocalRedirect("~/account/appearance");
    }
}

[NestedLocalTexts(Prefix = "Site.Settings.")]
public static class SettingsTexts
{
    public static readonly LocalText Appearance = "المظهر";
    public static readonly LocalText AppearanceHelp = "يخصك وحدك ويتبعك إلى أي جهاز. كل اختيار يُحفظ وحده ولا يغيّر غيره.";
    public static readonly LocalText Theme = "السمة";
    public static readonly LocalText ThemeHelp = "ألوان الواجهة كلها. الشعار الأحمر ثابت في كل السمات.";
    public static readonly LocalText Default = "الافتراضي";
    public static readonly LocalText DarkWithDevice = "داكن مع الجهاز";
    public static readonly LocalText DarkWithDeviceHelp = "يستخدم السمة الداكنة عندما يكون جهازك داكنًا، وسمتك المختارة في غير ذلك.";
    public static readonly LocalText HighContrast = "تباين عالٍ";
    public static readonly LocalText HighContrastHelp = "أسود على أبيض وحدود واضحة. يحل محل السمة ما دام مفعّلًا.";
    public static readonly LocalText GridDensity = "كثافة الجداول";
    public static readonly LocalText GridDensityHelp = "ارتفاع الصفوف في كل الجداول. المضغوطة تعرض صفوفًا أكثر.";
    public static readonly LocalText Compact = "مضغوطة";
    public static readonly LocalText Comfortable = "مريحة";
    public static readonly LocalText RecordLayout = "تخطيط صفحة السجل";
    public static readonly LocalText RecordLayoutHelp = "شكل صفحة المنتج: أقسام في تبويبات، أو كل الأقسام في صفحة واحدة.";
    public static readonly LocalText Tabbed = "تبويبات";
    public static readonly LocalText Classic = "كلاسيكي";
    public static readonly LocalText Digits = "الأرقام";
    public static readonly LocalText DigitsHelp = "شكل الأعداد والمبالغ والتواريخ في الواجهة العربية. القيم نفسها لا تتغير، والرموز والملفات المصدَّرة تبقى كما هي.";
    public static readonly LocalText DigitsLatin = "أرقام لاتينية";
    public static readonly LocalText DigitsArabic = "أرقام عربية";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText Saved = "تم الحفظ.";
    public static readonly LocalText NotSaved = "لم يُحفظ الاختيار. تحقق من الاتصال ثم احفظ مرة أخرى.";

    public static readonly LocalText ThemeHaly = "هالي تيل";
    public static readonly LocalText ThemeHalyRed = "هالي ريد";
    public static readonly LocalText ThemeWhite = "هالي وايت";
    public static readonly LocalText ThemeBlue = "هالي بلو";
    public static readonly LocalText ThemeBlueClassic = "هالي بلو كلاسيك";
    public static readonly LocalText ThemeBlueDark = "هالي بلو دارك";

    /// <summary>The ids are in <see cref="Lozema.AspNetCore.LozemaThemes"/>; a test compares the names with those of the design.</summary>
    public static IReadOnlyList<(string Id, LocalText Name)> Themes =>
        [("azure-accessible", ThemeBlue), ("haly", ThemeHaly), ("haly-red", ThemeHalyRed), ("lozema-white", ThemeWhite), ("azure-classic", ThemeBlueClassic), ("azure-dark", ThemeBlueDark)];
}
