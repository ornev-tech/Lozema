using Serenity.ComponentModel;

namespace Shop;

/// <summary>The parts of a Saudi address. For other countries give each its own form.</summary>
[FormScript("Shop.AddressEditorExample")]
public class AddressEditorForm
{
    [DisplayText("رقم المبنى" /* Building number */), HalfWidth, MaskedEditor(Mask = "9999")]
    public string? Building { get; set; }

    [DisplayText("الشارع" /* Street */), HalfWidth]
    public string? Street { get; set; }

    [DisplayText("الحي" /* District */), HalfWidth]
    public string? District { get; set; }

    [DisplayText("المدينة" /* City */), HalfWidth]
    public string? City { get; set; }

    [DisplayText("الرمز البريدي" /* Postal code */), HalfWidth, MaskedEditor(Mask = "99999")]
    public string? PostalCode { get; set; }
}
