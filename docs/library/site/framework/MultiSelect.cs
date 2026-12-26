using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.MultiSelectExample")]
public class MultiSelectForm
{
    [DisplayText("التصنيفات" /* Categories */), LookupEditor("Shop.Category", Multiple = true)]
    public List<int>? CategoryIds { get; set; }
}
