using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.UrlInputExample")]
public class UrlInputForm
{
    [DisplayText("الموقع" /* Website */), URLEditor, MaxLength(200)]
    public string? Website { get; set; }
}
