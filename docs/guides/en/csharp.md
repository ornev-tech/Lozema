# C# and ASP.NET Core

`Lozema.AspNetCore` serves the design from an ASP.NET Core application and chooses language and theme on the server, before the page is drawn. It needs .NET 10 and no other framework.

## Add it

It is not on NuGet yet, so reference the project from a copy of this repository. Build the design files first; the project refuses to build without them.

```sh
pnpm build --web
dotnet add MyApp.csproj reference ../Lozema/src/Lozema.AspNetCore/Lozema.AspNetCore.csproj
```

## A complete small application

```csharp
using System.Globalization;
using Lozema.AspNetCore;
using Lozema.AspNetCore.Culture;
using Lozema.AspNetCore.Hosting;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddLozemaLanguage();
builder.Services.AddLozemaThemes();

var app = builder.Build();
app.UseLozemaSecurityHeaders();
app.UseLozemaErrorPages();
app.UseLozemaStaticFiles();
app.UseLozemaLanguage();

app.MapGet("/", (IOptions<LozemaThemeSettings> themes) =>
{
    var culture = CultureInfo.CurrentUICulture;
    var title = culture.Name == LozemaCultures.Arabic ? "مرحبًا" : "Welcome";
    return Results.Content($"""
        <!doctype html>
        <html lang="{culture.Name}" dir="{LozemaCultures.Direction(culture)}" data-lz-theme="{themes.Value.DefaultTheme}">
        <head><meta charset="utf-8"><title>{title}</title><link rel="stylesheet" href="/_content/Lozema/lozema-core.css"></head>
        <body><main><h1>{LozemaIcons.Of("home")} {title}</h1></main></body>
        </html>
        """, "text/html; charset=utf-8");
});
app.MapPost("/language/{language}", (string language, HttpResponse response) =>
{
    response.RememberLanguage(language);
    return Results.LocalRedirect("/");
});
app.Run();
```

A check of this repository takes this code from the page, starts it in an empty folder and asks for both languages.

In an application where people sign in, `UseLozemaLanguage` stands after `UseAuthentication`. Register an `ISavedLanguage` to use the language that a person saved.

## What each part does

| Call | What it does |
| --- | --- |
| `AddLozemaLanguage`, `UseLozemaLanguage` | The saved language, then the cookie, then Arabic. The browser is not asked |
| `AddLozemaThemes` | Reads `Appearance:DefaultTheme`. An unknown theme stops the start |
| `UseLozemaSecurityHeaders` | A content security policy: scripts from your own site only |
| `UseLozemaErrorPages` | Error pages in the language of the reader, with a reference number for the log |
| `UseLozemaStaticFiles` | Compressed files with the right time to keep them. In place of `UseStaticFiles` |
| `LozemaIcons.Of("home")` | The markup of an icon |
| `ArabicSearch` | Functions and a sort order for Arabic search in PostgreSQL |
| `DateRule.TryRead`, `Resolve` | Reads a period that was saved as a rule, such as the last 30 days, and gives its dates for one day. The same dates as in the browser |
| `PageMessages` | Collects the errors and warnings of a service in one answer, which `MessageCenter` on the page reads. `HasErrors` says whether saving is out of the question |
| `Formula.TryRead`, `Evaluate` | Checks and works out a formula that a person wrote. It reads only the fields you name, calls nothing and has limits, so it needs no trust |
| `AddLozemaFiles`, `MapLozemaFiles` | Folders and files for the file manager. You register an `IFileStore`, such as `DiskFileStore`, and an `IFileRights` that says who may do what. Without the rights the application does not start |

## Dates and numbers

`LozemaCultures` states how both languages write them. Do not use `ar-SA` in its place: it changes every date to the Hijri calendar.
