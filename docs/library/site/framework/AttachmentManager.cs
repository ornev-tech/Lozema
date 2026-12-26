using Serenity.ComponentModel;

namespace Shop;

/// <summary>Files that are saved with the form. The React component keeps each one at once, without the form.</summary>
[FormScript("Shop.AttachmentManagerExample")]
public class AttachmentManagerForm
{
    [DisplayText("ملفات الطلب" /* Files of the order */), MultipleFileUploadEditor(AllowedExtensions = ".pdf;.docx;.png;.jpg", MaxSize = 5 * 1024 * 1024, FilenameFormat = "Order/~")]
    public string? Files { get; set; }
}
