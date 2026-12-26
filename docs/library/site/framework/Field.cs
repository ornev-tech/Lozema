using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.FieldExample")]
public class FieldForm
{
    [DisplayText("السعر" /* Price */), Hint("قبل الضريبة" /* Without tax */), Required]
    public decimal? Price { get; set; }

    [DisplayText("الرمز" /* Code */), ReadOnly(true)]
    public string? Code { get; set; }
}
