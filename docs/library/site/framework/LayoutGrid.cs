using Serenity.ComponentModel;

namespace Shop;

/// <summary>A form has the twelve columns too: on a wide screen two fields share a row, on a phone each has its own.</summary>
[FormScript("Shop.LayoutGridExample")]
public class LayoutGridForm
{
    [DisplayText("اسم المنتج" /* Product name */), FullWidth]
    public string? Name { get; set; }

    [DisplayText("السعر" /* Price */), HalfWidth]
    public decimal? Price { get; set; }

    [DisplayText("الكمية" /* Quantity */), HalfWidth]
    public int? Quantity { get; set; }
}
