using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.FormSectionExample")]
public class FormSectionForm
{
    [Category("بيانات المنتج" /* Product details */)]
    [DisplayText("اسم المنتج" /* Product name */), Required]
    public string? Name { get; set; }

    /// <summary>A section goes on until the next one. This one can be closed.</summary>
    [Category("المخزون" /* Stock */), Collapsible]
    [DisplayText("الكمية" /* Quantity */)]
    public int? Quantity { get; set; }

    [DisplayText("أقل كمية" /* Lowest quantity */)]
    public int? Lowest { get; set; }
}
