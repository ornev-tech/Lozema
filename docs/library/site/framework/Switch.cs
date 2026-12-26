using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.SwitchExample")]
public class SwitchForm
{
    /// <summary>A form of the framework draws a yes or no as a checkbox, because it is saved together with the other fields. A switch acts at once.</summary>
    [DisplayText("يظهر في المتجر" /* Shown in the shop */), BooleanEditor]
    public bool? Shown { get; set; }
}
