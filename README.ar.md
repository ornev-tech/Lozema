<div dir="rtl">

# لوزيما

[English](README.md)

نظام تصميم مفتوح لتطبيقات الأعمال، صُنع للعربية أولًا وهو كامل بالإنجليزية: أنماط ومظاهر، ومكونات React، وجدول بيانات، وتطبيق إدارة على ASP.NET Core.

**قيد التطوير.** لم يصدر شيء بعد، ولا توجد حزمة على npm أو NuGet. قد تتغير الأسماء والأشكال.

## ما تحصل عليه

- العربية من اليمين إلى اليسار والإنجليزية من اليسار إلى اليمين، في المكونات نفسها. تتبع التواريخ والأرقام والمبالغ والبحث والترتيب اللغة.
- ستة مظاهر ووضع بتباين عالٍ، مصنوعة من رموز. غيّرها، أو اصنع مظهرك في محرر المظهر.
- مكونات للأزرار والحقول والاختيارات والتواريخ والنوافذ والرسائل والنماذج والرسوم والبيانات الكثيرة، مع أنواعها.
- جدول لقوائم من آلاف الصفوف.
- لوحة المفاتيح وقارئات الشاشة في حساب كل جزء. الهدف WCAG 2.2، المستوى AA.
- رخصة MIT. ويأتي الخطان برخصة SIL Open Font License.

لا تحتاج إلى خادم لوزيما ولا قاعدة بياناتها ولا تطبيق إدارتها لاستخدام المكتبة.

## استخدم المكونات في تطبيقك

الحزم غير منشورة. اصنعها من المصدر في نحو دقيقة. تحتاج إلى Node 22 وpnpm 10.

</div>

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm packages
```

<div dir="rtl">

انسخ الملفات من `artifacts/packages` إلى مجلد `packages` في تطبيقك وثبّتها فيه:

</div>

```sh
npm install ./packages/lozema-core-0.1.0.tgz ./packages/lozema-react-0.1.0.tgz react react-dom
```

<div dir="rtl">

اكتب `<html lang="ar" dir="rtl" data-lz-theme="azure-accessible">`، أو `lang="en" dir="ltr"` للإنجليزية. ثم:

</div>

```tsx
import '@lozema/core/styles.css';
import { Button, LozemaProvider } from '@lozema/react';

export const App = () => (
  <LozemaProvider language="en">
    <Button variant="main" icon="check">Save</Button>
  </LozemaProvider>
);
```

<div dir="rtl">

يكمل دليل [البدء](docs/guides/ar/getting-started.md) من هنا. و[examples/react-app](examples/react-app/README.md) تطبيق صغير كامل.

## الحزم

| الحزمة | ما هي | تثبّت |
| --- | --- | --- |
| `@lozema/core` | الأنماط والمظاهر والخطوط والأيقونات ودوال النصوص والتواريخ. دون إطار | لا شيء |
| `@lozema/react` | مكونات React | `@lozema/core` |
| `@lozema/bridge` | شكل جدول البيانات وإطار الإدارة المجاني والعمل فيهما بلوحة المفاتيح | `@lozema/core` |
| `Lozema.AspNetCore` | اللغة والمظهر والملفات وصفحات الخطأ في ASP.NET Core | لا شيء غير ‎.NET 10 |

## الأدلة

| للتطبيقات | للوزيما نفسها |
| --- | --- |
| [البدء](docs/guides/ar/getting-started.md)، [تثبيت التطبيق باستخدام Docker](docs/guides/ar/docker.md) | [البنية](docs/guides/ar/architecture.md) |
| [مكونات React](docs/guides/ar/react.md) | [العمل على لوزيما](docs/guides/ar/developer.md) |
| [نظام التصميم](docs/guides/ar/design-system.md) | [المساهمة بمكوّن](docs/guides/ar/contributing-components.md) |
| [المظاهر](docs/guides/ar/themes.md) | [الاختبار](docs/guides/ar/testing.md) |
| [العربية والكتابة من اليمين](docs/guides/ar/arabic-rtl.md) | [الإصدارات والانتقال](docs/guides/ar/versioning-migration.md) |
| [إتاحة الوصول](docs/guides/ar/accessibility.md) | [الرخص](docs/guides/ar/licenses.md) |
| [لغة C# وASP.NET Core](docs/guides/ar/csharp.md)، [كتابة وحدة](docs/guides/ar/modules.md)، [إطار الإدارة المجاني](docs/guides/ar/serenity.md) | [حالة العمل](docs/IMPLEMENTATION-STATUS.md) |

يصنع `pnpm build --web` موقع مكتبة المكونات، وفيه مثال حي لكل مكوّن، في `docs/library/dist/site`.

## تطبيق الإدارة

يستخدم [examples/Lozema.Admin](examples/Lozema.Admin/README.md) كل ما هنا: الأشخاص والأدوار والمنتجات والطلبات والتقارير والمهام والإعدادات، على ‎.NET 10 وPostgreSQL. وله تعليماته الخاصة.

## شارك

اقرأ [CONTRIBUTING.md](CONTRIBUTING.md). ولخطأ في الأمان اقرأ [SECURITY.md](SECURITY.md) أولًا. والتغييرات في [CHANGELOG.ar.md](CHANGELOG.ar.md).

## الرخصة

[MIT](LICENSE). أعمال الآخرين مذكورة في [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

</div>
