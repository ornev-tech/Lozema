# العمل مع Serenity Free <!-- dependency-note -->

يقوم تطبيق الإدارة في لوزيما على Serenity Free، وهو إطار مفتوح لـ ASP.NET Core برخصة MIT. تعطي `Lozema.Bridge` قوائمه ونماذجه ونوافذه شكل لوزيما. لا تستبدل جزءًا من الإطار، ولا تحوي شيئًا من نسخته المدفوعة. <!-- dependency-note -->

## أي طريق تختار

| لديك | استخدم |
| --- | --- |
| تطبيق React دون الإطار | [مكونات React](react.md). تجاوز هذه الصفحة |
| قوائم ونماذج من الإطار | الجسر. تبقى صفحاتك كما هي |
| صفحة من الإطار فيها جزء خاص | الجسر، ومكوّن React داخل تلك الصفحة |

## إضافة الجسر إلى تطبيق

أضف مرجعًا إلى المشروعين من نسخة من هذا المستودع. ليسا على NuGet بعد.

```sh
pnpm build --web
dotnet add MyApp.csproj reference ../Lozema/src/Lozema.AspNetCore/Lozema.AspNetCore.csproj
dotnet add MyApp.csproj reference ../Lozema/src/Lozema.Bridge/Lozema.Bridge.csproj
```

ثم اكتب سطرين في رأس التخطيط. يحمّل العرض الجزئي الأنماط والبرامج بالترتيب الصحيح.

```html
<link rel="stylesheet" href="~/_content/Lozema/lozema-core.css" asp-append-version="true">
<partial name="_LozemaBridge" />
```

من بعدها يُكيَّف كل جدول وكل نموذج من الإطار. لا تحتاج أي صفحة إلى تغيير.

## القوائم

`ListGrid` من `@lozema/bridge/list-grid` قائمة يقف بحثها ومرشحاتها فوقها في React، وتعرض بطاقات على الهاتف. وتضيف `editCells` و`loadWhileScrolling` و`adaptTree` من `@lozema/bridge/rows` التعديل داخل القائمة والقوائم الطويلة والأشجار. يصفها كلها [دليل الجسر](../../../src/Lozema.Bridge/README.md) مع حدودها.

## مكوّن React داخل صفحة من الإطار

تضع `connectReact` من `@lozema/bridge/react` محررًا من الإطار داخل `Field` من لوزيما، أو مكوّن React داخل نافذة من الإطار. الأمثلة الحية في [examples/Lozema.Admin](../../../examples/Lozema.Admin/README.md).

## الإصدارات

بُني الجسر واختُبر مع الإصدار 10.19.0 من الإطار. قد يعمل إصدار آخر، لكن لا فحص يؤكد ذلك.
