using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.DateTimePickerExample")]
public class DateTimePickerForm
{
    [DisplayText("موعد الاستلام" /* Pick-up time */), DateTimeEditor(IntervalMinutes = 30)]
    public DateTime? PickupAt { get; set; }
}
