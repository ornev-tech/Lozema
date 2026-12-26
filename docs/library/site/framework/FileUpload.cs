using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.FileUploadExample")]
public class FileUploadForm
{
    /// <summary>The server checks size and kind again before it keeps the file.</summary>
    [DisplayText("العقد" /* Contract */), FileUploadEditor(AllowedExtensions = ".pdf", MaxSize = 5 * 1024 * 1024, FilenameFormat = "Contract/~")]
    public string? Contract { get; set; }
}
