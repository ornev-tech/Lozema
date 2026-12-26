using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.MoneyInputExample")]
public class MoneyInputForm
{
    [DisplayText("السعر" /* Price */), DecimalEditor(MinValue = "0.00", MaxValue = "999999.99")]
    public decimal? Price { get; set; }
}
