# لغة C# وASP.NET Core

تقدّم `Lozema.AspNetCore` التصميم من تطبيق ASP.NET Core، وتختار اللغة والمظهر على الخادم قبل رسم الصفحة. تحتاج إلى ‎.NET 10 ولا تحتاج إلى إطار آخر.

## إضافتها

ليست على NuGet بعد، فأضف مرجعًا إلى المشروع من نسخة من هذا المستودع. ابنِ ملفات التصميم أولًا، فالمشروع يرفض البناء دونها.

```sh
pnpm build --web
dotnet add MyApp.csproj reference ../Lozema/src/Lozema.AspNetCore/Lozema.AspNetCore.csproj
```

## تطبيق صغير كامل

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

يأخذ أحد فحوص هذا المستودع هذه الشيفرة من الصفحة، ويشغّلها في مجلد فارغ، ويطلب اللغتين.

في تطبيق يسجّل فيه الأشخاص الدخول تقف `UseLozemaLanguage` بعد `UseAuthentication`. سجّل `ISavedLanguage` لاستخدام اللغة التي حفظها الشخص.

## ما يفعله كل جزء

| الاستدعاء | ما يفعله |
| --- | --- |
| `AddLozemaLanguage`، `UseLozemaLanguage` | اللغة المحفوظة، ثم ملف تعريف الارتباط، ثم العربية. لا يُسأل المتصفح |
| `AddLozemaThemes` | يقرأ `Appearance:DefaultTheme`. المظهر المجهول يوقف التشغيل |
| `UseLozemaSecurityHeaders` | سياسة أمان للمحتوى: البرامج من موقعك فقط |
| `UseLozemaErrorPages` | صفحات خطأ بلغة القارئ، وفيها رقم مرجعي للسجل |
| `UseLozemaStaticFiles` | ملفات مضغوطة بمدة حفظ صحيحة. بدلًا من `UseStaticFiles` |
| `LozemaIcons.Of("home")` | شيفرة الأيقونة |
| `ArabicSearch` | دوال وترتيب للبحث العربي في PostgreSQL |
| `DateRule.TryRead`، `Resolve` | يقرأ فترة حُفظت كقاعدة، مثل آخر 30 يومًا، ويعطي تواريخها ليوم محدد. وهي نفسها تواريخ المتصفح |
| `PageMessages` | يجمع أخطاء الخدمة وتحذيراتها في رد واحد يقرؤه `MessageCenter` في الصفحة. `HasErrors` يقول إن كان الحفظ ممنوعًا |
| `Formula.TryRead`، `Evaluate` | يفحص معادلة كتبها شخص ويحسبها. يقرأ الحقول التي تسميها فقط، ولا يستدعي شيئًا، وله حدود، فلا يحتاج إلى ثقة بمن كتبها |
| `AddLozemaFiles`، `MapLozemaFiles` | مجلدات وملفات لمدير الملفات. تسجّل `IFileStore` مثل `DiskFileStore`، و`IFileRights` الذي يقول من يستطيع ماذا. من دون الصلاحيات لا يعمل التطبيق |

## التواريخ والأرقام

تحدد `LozemaCultures` كيف تكتبها كل لغة. لا تستخدم `ar-SA` مكانها، فهي تحوّل كل تاريخ إلى التقويم الهجري.
