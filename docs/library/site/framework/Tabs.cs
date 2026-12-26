using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.TabsExample")]
public class TabsForm
{
    [Tab("عام" /* General */)]
    [DisplayText("اسم المنتج" /* Product name */), Required]
    public string? Name { get; set; }

    [Tab("الشحن" /* Shipping */)]
    [DisplayText("الوزن بالكيلو" /* Weight in kg */)]
    public decimal? Weight { get; set; }
}
