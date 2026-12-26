using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.TranslationFieldsExample")]
public class TranslationFieldsForm
{
    /// <summary>One property for each language. The field of a missing text says so in its hint.</summary>
    [Category("الاسم" /* Name */)]
    [DisplayText("العربية" /* Arabic */), Required, MaxLength(80)]
    public string? ArabicName { get; set; }

    [DisplayText("الإنجليزية" /* English */), Hint("يظهر الاسم العربي إن تُرك فارغًا" /* The Arabic name is shown when this is empty */), MaxLength(80)]
    public string? EnglishName { get; set; }
}
