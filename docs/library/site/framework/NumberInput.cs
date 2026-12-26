using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.NumberInputExample")]
public class NumberInputForm
{
    [DisplayText("الكمية" /* Quantity */), IntegerEditor(MinValue = 0, MaxValue = 9999)]
    public int? Quantity { get; set; }
}
