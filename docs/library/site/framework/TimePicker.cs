using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.TimePickerExample")]
public class TimePickerForm
{
    [DisplayText("يبدأ الاستلام" /* Pick-up starts */), TimeSpanEditor]
    public TimeSpan? OpensAt { get; set; }
}
