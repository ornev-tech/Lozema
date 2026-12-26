using Lozema.AspNetCore.Hosting;
using Microsoft.AspNetCore.Builder;

namespace Shop;

public static class ShopPages
{
    /// <summary>Pages for 404, 403 and 500 in the language of the reader. The reference number on them is in the log.</summary>
    public static IApplicationBuilder UseShopPages(this IApplicationBuilder app) => app
        .UseLozemaErrorPages()
        .UseLozemaStaticFiles();
}
