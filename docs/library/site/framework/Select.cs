using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[EnumKey("Shop.ProductStatus")]
public enum ProductStatus
{
    [Description("متاح" /* Available */)] Active = 1,
    [Description("موقوف" /* Paused */)] Paused = 2,
    [Description("مسودة" /* Draft */)] Draft = 3,
}

[FormScript("Shop.SelectExample")]
public class SelectForm
{
    /// <summary>A property of an enum is a list by itself.</summary>
    [DisplayText("الحالة" /* Status */), Required]
    public ProductStatus? Status { get; set; }
}
