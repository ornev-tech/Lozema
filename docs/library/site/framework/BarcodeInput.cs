using Serenity.ComponentModel;

namespace Shop;

/// <summary>A scanner that types works in every text field. The last digit is checked on the server.</summary>
[FormScript("Shop.BarcodeInputExample")]
public class BarcodeInputForm
{
    [DisplayText("باركود المنتج" /* Barcode of the product */), MaxLength(14), CssClass("lz-ltr")]
    public string? Barcode { get; set; }

    /// <summary>Counted from the right, every second digit weighs three.</summary>
    public static bool IsChecked(string digits) =>
        digits.Length is 8 or 12 or 13 or 14 && digits.All(char.IsAsciiDigit)
        && digits.Reverse().Select((digit, index) => (digit - '0') * (index % 2 == 0 ? 1 : 3)).Sum() % 10 == 0;
}
