using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.LookupCreateExample")]
public class LookupCreateForm
{
    /// <summary>The dialog of the category opens from the list, for people who may add one.</summary>
    [DisplayText("التصنيف" /* Category */), LookupEditor("Shop.Category", InplaceAdd = true, DialogType = "Shop.CategoryDialog", InplaceAddPermission = "Shop:Categories")]
    public int? CategoryId { get; set; }
}
