using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.ComboboxExample")]
public class ComboboxForm
{
    /// <summary>The list is a class with <c>[LookupScript]</c> on the server. The field has a search by itself.</summary>
    [DisplayText("المستودع" /* Warehouse */), LookupEditor("Shop.Warehouse")]
    public int? WarehouseId { get; set; }
}
