using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[EnumKey("Shop.Delivery")]
public enum Delivery
{
    [Description("توصيل إلى المنزل" /* Home delivery */)] Home = 1,
    [Description("استلام من الفرع" /* Pick up at a branch */)] Branch = 2,
}

[FormScript("Shop.RadioGroupExample")]
public class RadioGroupForm
{
    [DisplayText("التسليم" /* Delivery */), RadioButtonEditor, Required]
    public Delivery? Delivery { get; set; }
}
