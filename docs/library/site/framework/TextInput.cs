using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.TextInputExample")]
public class TextInputForm
{
    [DisplayText("اسم المنتج" /* Product name */), Required, MaxLength(80), Placeholder("كما يظهر في الفاتورة" /* As on the invoice */)]
    public string? Name { get; set; }
}
