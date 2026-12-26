using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Host;

public static class SafeAddress
{
    /// <summary>The address when it belongs to this site, otherwise the first page. An address of another site is never followed.</summary>
    public static string SafeReturn(this IUrlHelper url, string? address)
    {
        ArgumentNullException.ThrowIfNull(url);
        return url.IsLocalUrl(address) ? address! : "~/";
    }
}
