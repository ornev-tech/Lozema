using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.DatePickerExample")]
public class DatePickerForm
{
    [DisplayText("تاريخ التسليم" /* Delivery date */), DateEditor(MinValue = "2026-01-01")]
    public DateTime? DueDate { get; set; }
}
