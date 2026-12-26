using Serenity.ComponentModel;

namespace Shop;

[FormScript("Shop.PasswordInputExample")]
public class PasswordInputForm
{
    [DisplayText("كلمة المرور" /* Password */), PasswordEditor, Required]
    public string? Password { get; set; }
}
