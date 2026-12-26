using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.MaskedInputExample")]
public class MaskedInputForm
{
    [DisplayText("الرقم الضريبي" /* Tax number */), MaskedEditor(Mask = "999-999-999")]
    public string? TaxNumber { get; set; }
}
