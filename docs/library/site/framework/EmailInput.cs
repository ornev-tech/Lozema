using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.EmailInputExample")]
public class EmailInputForm
{
    [DisplayText("البريد الإلكتروني" /* Email */), EmailAddressEditor, MaxLength(100)]
    public string? Email { get; set; }
}
