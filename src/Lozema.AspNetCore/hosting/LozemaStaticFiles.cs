using System.Diagnostics.CodeAnalysis;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Net.Http.Headers;

namespace Lozema.AspNetCore.Hosting;

/// <summary>
/// Scripts, styles and fonts. A publish writes a compressed copy beside each file (.br and .gz); this sends that copy
/// and tells the browser how long it may keep a file. Pages and answers of services are never compressed here,
/// because they hold tokens.
/// </summary>
public static partial class LozemaStaticFiles
{
    private static readonly (string Encoding, string Extension)[] Copies = [("br", ".br"), ("gzip", ".gz")];
    private static readonly FileExtensionContentTypeProvider Types = new();

    /// <summary>Use it in place of <c>UseStaticFiles</c>.</summary>
    public static IApplicationBuilder UseLozemaStaticFiles(this IApplicationBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);
        var files = app.ApplicationServices.GetRequiredService<IWebHostEnvironment>().WebRootFileProvider;
        app.Use(async (context, next) =>
        {
            var asked = context.Request.Path;
            if (CopyOf(context.Request, files) is { } copy)
                context.Request.Path = asked + copy;
            try
            {
                await next(context);
            }
            finally
            {
                context.Request.Path = asked;
            }
        });
        return app.UseStaticFiles(new StaticFileOptions
        {
            FileProvider = files,
            ContentTypeProvider = new TypeWithoutCopy(),
            OnPrepareResponse = answer => Describe(answer.Context, answer.File.Name),
        });
    }

    private static string? CopyOf(HttpRequest request, IFileProvider files)
    {
        if ((!HttpMethods.IsGet(request.Method) && !HttpMethods.IsHead(request.Method)) || !Compressible().IsMatch(request.Path.Value ?? ""))
            return null;
        var accepted = request.GetTypedHeaders().AcceptEncoding;
        foreach (var (encoding, extension) in Copies)
        {
            if (accepted.Any(a => a.Value.Equals(encoding, StringComparison.OrdinalIgnoreCase) && a.Quality is null or > 0)
                && files.GetFileInfo(request.Path + extension).Exists)
                return extension;
        }
        return null;
    }

    private static void Describe(HttpContext context, string file)
    {
        var headers = context.Response.Headers;
        var name = file;
        foreach (var (encoding, extension) in Copies)
        {
            if (!file.EndsWith(extension, StringComparison.OrdinalIgnoreCase))
                continue;
            headers.ContentEncoding = encoding;
            name = file[..^extension.Length];
        }
        if (Compressible().IsMatch(name))
            headers.Append(HeaderNames.Vary, HeaderNames.AcceptEncoding);
        // Everybody can read these files anyway. A closed frame has no origin of its own, and gets scripts and fonts only this way.
        headers.AccessControlAllowOrigin = "*";
        // With a version, or a hash of the content in the name, a new file gets a new address.
        if (context.Request.Query.ContainsKey("v") || HashInName().IsMatch(name))
            headers.CacheControl = "public, max-age=31536000, immutable";
        else if (name.EndsWith(".woff2", StringComparison.OrdinalIgnoreCase))
            headers.CacheControl = "public, max-age=604800";
        else
            headers.CacheControl = "no-cache";
    }

    [GeneratedRegex(@"\.(css|js|json|map|svg|txt)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Compressible();

    [GeneratedRegex(@"-[A-Z0-9]{8}\.(js|css)$", RegexOptions.CultureInvariant)]
    private static partial Regex HashInName();

    /// <summary>The type of "page.js.br" is that of "page.js".</summary>
    private sealed class TypeWithoutCopy : IContentTypeProvider
    {
        public bool TryGetContentType(string subpath, [MaybeNullWhen(false)] out string contentType)
        {
            foreach (var (_, extension) in Copies)
            {
                if (subpath.EndsWith(extension, StringComparison.OrdinalIgnoreCase))
                    subpath = subpath[..^extension.Length];
            }
            return Types.TryGetContentType(subpath, out contentType);
        }
    }
}
