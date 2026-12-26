using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.TextAreaExample")]
public class TextAreaForm
{
    [DisplayText("ملاحظات" /* Notes */), TextAreaEditor(Rows = 4), MaxLength(500)]
    public string? Notes { get; set; }
}
