using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.CheckboxGroupExample")]
public class CheckboxGroupForm
{
    [DisplayText("التصنيفات" /* Categories */), CheckLookupEditor("Shop.Category", ShowSelectAll = true)]
    public List<int>? CategoryIds { get; set; }
}
