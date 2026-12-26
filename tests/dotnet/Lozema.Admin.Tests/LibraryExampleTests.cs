using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Abstractions;
using Serenity.PropertyGrid;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The C# examples of the component library are compiled with this project. Here the framework makes a form of each, as for a page.</summary>
public class LibraryExampleTests
{
    public static TheoryData<string, string> Forms => new()
    {
        { "TextInput", "Name:String" },
        { "TextArea", "Notes:TextArea" },
        { "NumberInput", "Quantity:Integer" },
        { "MoneyInput", "Price:Decimal" },
        { "EmailInput", "Email:EmailAddress" },
        { "UrlInput", "Website:URL" },
        { "PasswordInput", "Password:Password" },
        { "MaskedInput", "TaxNumber:Masked" },
        { "Checkbox", "Tracked:Boolean" },
        { "Switch", "Shown:Boolean" },
        { "RadioGroup", "Delivery:RadioButton" },
        { "Select", "Status:Enum" },
        { "Combobox", "WarehouseId:Lookup" },
        { "MultiSelect", "CategoryIds:Lookup" },
        { "CheckboxGroup", "CategoryIds:CheckLookup" },
        { "LookupCreate", "CategoryId:Lookup" },
        { "DatePicker", "DueDate:Date" },
        { "DateTimePicker", "PickupAt:DateTime" },
        { "TimePicker", "OpensAt:TimeSpan" },
        { "FileUpload", "Contract:ImageUpload" }, // the framework has one widget for both
        { "AttachmentManager", "Files:MultipleImageUpload" },
        { "ImageManager", "Pictures:MultipleImageUpload" },
        { "TimeRangePicker", "From:TimeSpan To:TimeSpan" },
        { "QuantityInput", "Weight:Decimal Unit:Enum" },
        { "RecurrenceEditor", "Start:Date Every:Integer Unit:Enum Until:Date" },
        { "BarcodeInput", "Barcode:String" },
        { "FormulaEditor", "Formula:TextArea" },
        { "AddressEditor", "Building:Masked Street:String District:String City:String PostalCode:Masked" },
        { "Field", "Price:Decimal Code:String" },
        { "FormSection", "Name:String Quantity:Integer Lowest:Integer" },
        { "LayoutGrid", "Name:String Price:Decimal Quantity:Integer" },
        { "Tabs", "Name:String Weight:Decimal" },
        { "TranslationFields", "ArabicName:String EnglishName:String" },
        { "Product", "Name:String Code:String Price:Decimal Quantity:Integer Tracked:Boolean Lowest:Integer Weight:Decimal" },
    };

    private static List<Serenity.ComponentModel.PropertyItem> ItemsOf(Type form)
    {
        using var services = new ServiceCollection().AddMemoryCache().BuildServiceProvider();
        return [.. new DefaultPropertyItemProvider(services, new DefaultTypeSource([typeof(DefaultPropertyItemProvider).Assembly])).GetPropertyItemsFor(form, null)];
    }

    [Theory, MemberData(nameof(Forms))]
    public void TheFrameworkMakesTheFormOfAnExample(string page, string expected)
    {
        var form = typeof(LibraryExampleTests).Assembly.GetType($"Shop.{page}Form", throwOnError: true)!;
        Assert.Equal(expected, string.Join(' ', ItemsOf(form).Select(item => $"{item.Name}:{item.EditorType}")));
        Assert.All(ItemsOf(form), item => Assert.False(string.IsNullOrEmpty(item.Title)));
    }

    [Fact]
    public void NoFormOfTheExamplesIsLeftOut()
    {
        var forms = typeof(LibraryExampleTests).Assembly.GetTypes().Where(type => type.Namespace == "Shop" && type.GetCustomAttribute<Serenity.ComponentModel.FormScriptAttribute>() is not null);
        Assert.Equal(Forms.Select(row => $"{row.Data.Item1}Form").Order(StringComparer.Ordinal), forms.Select(type => type.Name).Order(StringComparer.Ordinal));
    }

    [Theory]
    [InlineData("2001234567893", true), InlineData("2001234567890", false), InlineData("96385074", true), InlineData("036000291452", true), InlineData("12", false)]
    public void TheExampleChecksTheLastDigitOfABarcode(string digits, bool isRight) => Assert.Equal(isRight, Shop.BarcodeInputForm.IsChecked(digits));

    [Fact]
    public void TheEnumOfARadioFieldArrivesByItsKey() =>
        Assert.Equal("Shop.Delivery", ItemsOf(typeof(Shop.RadioGroupForm)).Single().EditorParams["enumKey"]?.ToString());
}
