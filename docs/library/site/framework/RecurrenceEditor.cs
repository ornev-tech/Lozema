using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[EnumKey("Shop.RecurrenceUnit")]
public enum RecurrenceUnit
{
    [Description("يوم" /* Day */)] Day = 1,
    [Description("أسبوع" /* Week */)] Week = 2,
    [Description("شهر" /* Month */)] Month = 3,
    [Description("سنة" /* Year */)] Year = 4,
}

/// <summary>The same rule as single fields. The framework shows no next dates: the server works them out when it saves.</summary>
[FormScript("Shop.RecurrenceEditorExample")]
public class RecurrenceEditorForm
{
    [DisplayText("يبدأ" /* Starts */), HalfWidth]
    public DateTime Start { get; set; }

    [DisplayText("كل" /* Every */), QuarterWidth, IntegerEditor(MinValue = 1, MaxValue = 999), DefaultValue(1)]
    public int Every { get; set; }

    [DisplayText("الوحدة" /* Unit */), QuarterWidth]
    public RecurrenceUnit Unit { get; set; }

    [DisplayText("آخر يوم" /* Last day */), HalfWidth]
    public DateTime? Until { get; set; }
}
