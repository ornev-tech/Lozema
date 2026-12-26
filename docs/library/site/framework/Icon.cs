using Lozema.AspNetCore;
using Microsoft.AspNetCore.Html;

namespace Shop;

public static class ProductLinks
{
    /// <summary>In a Razor page this is <c>@LozemaIcons.Of("plus")</c>. The text carries the name, the icon is decoration.</summary>
    public static IHtmlContent New { get; } = new HtmlContentBuilder()
        .AppendHtml("<a class=\"lz-button\" href=\"/products/new\">")
        .AppendHtml(LozemaIcons.Of("plus"))
        .Append("منتج جديد" /* New product */)
        .AppendHtml("</a>");
}
