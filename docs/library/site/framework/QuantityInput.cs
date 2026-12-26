using System.ComponentModel;
using Serenity.ComponentModel;

namespace Shop;

[EnumKey("Shop.WeightUnit")]
public enum WeightUnit
{
    [Description("جم" /* g */)] Gram = 1,
    [Description("كجم" /* kg */)] Kilogram = 1000,
}

/// <summary>The number and its unit as two fields. The value of each unit is its factor, so the server can convert.</summary>
[FormScript("Shop.QuantityInputExample")]
public class QuantityInputForm
{
    [DisplayText("الوزن" /* Weight */), HalfWidth]
    public decimal Weight { get; set; }

    [DisplayText("الوحدة" /* Unit */), HalfWidth]
    public WeightUnit Unit { get; set; }
}
