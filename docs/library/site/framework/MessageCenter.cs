using Lozema.AspNetCore.Messages;

namespace Shop;

/// <summary>Finds every problem at once. The answer of the service carries the list as it is, and the page gives it to the MessageCenter.</summary>
public static class ProductCheck
{
    public static PageMessages Of(string? name, decimal? price, decimal cost)
    {
        var messages = new PageMessages();
        if (string.IsNullOrWhiteSpace(name))
            messages.Error("اكتب اسم المنتج." /* Enter the name of the product. */, "product-name");
        if (price < cost)
            messages.Warning("السعر أقل من التكلفة." /* The price is below the cost. */, "product-price");
        return messages;
    }
}
