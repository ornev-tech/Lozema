using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.ImageManagerExample")]
public class ImageManagerForm
{
    [DisplayText("صور المنتج" /* Product pictures */), MultipleImageUploadEditor(MaxSize = 5 * 1024 * 1024, FilenameFormat = "Product/~")]
    public string? Pictures { get; set; }
}
