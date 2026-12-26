using Serenity.ComponentModel;

namespace Shop;

/// <summary>Two times beside each other. The framework does not check their order: do it in the save handler.</summary>
[FormScript("Shop.TimeRangePickerExample")]
public class TimeRangePickerForm
{
    [DisplayText("من" /* From */), HalfWidth, TimeSpanEditor]
    public TimeSpan From { get; set; }

    [DisplayText("إلى" /* To */), HalfWidth, TimeSpanEditor]
    public TimeSpan To { get; set; }
}
