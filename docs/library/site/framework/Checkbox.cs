using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.CheckboxExample")]
public class CheckboxForm
{
    [DisplayText("تنبيه عند النقص" /* Warn when low */), BooleanEditor]
    public bool? Tracked { get; set; }
}
