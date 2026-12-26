using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

/// <summary>The page asks for this description by its key and draws the form from it.</summary>
[FormScript("Shop.Product")]
public class ProductForm
{
    [Tab("عام" /* General */), Category("بيانات المنتج" /* Product details */)]
    [DisplayText("اسم المنتج" /* Product name */), Required, MaxLength(80)]
    public string? Name { get; set; }

    [DisplayText("الرمز" /* Code */), ReadOnly(true), Hint("يظهر في الفاتورة ولا يتغير بعد الحفظ" /* Shown on the invoice, fixed after saving */)]
    public string? Code { get; set; }

    [DisplayText("السعر" /* Price */), Required, DecimalEditor(MinValue = "0", MaxValue = "999999.99")]
    public decimal? Price { get; set; }

    [Category("المخزون" /* Stock */), Collapsible]
    [DisplayText("الكمية" /* Quantity */)]
    public int? Quantity { get; set; }

    [DisplayText("تنبيه عند النقص" /* Warn when low */)]
    public bool? Tracked { get; set; }

    [DisplayText("أقل كمية" /* Lowest quantity */), Required, VisibleWhen(nameof(Tracked))]
    public int? Lowest { get; set; }

    [Tab("الشحن" /* Shipping */), Category("الطرد" /* Parcel */)]
    [DisplayText("الوزن بالكيلو" /* Weight in kg */)]
    public decimal? Weight { get; set; }
}
