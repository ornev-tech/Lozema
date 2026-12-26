# العمل على لوزيما

لمن يغيّر لوزيما نفسها. لاستخدامها في تطبيقك اقرأ [البدء](getting-started.md).

## التجهيز

تحتاج إلى Node 22 وpnpm 10. وتحتاج إلى ‎.NET 10 SDK لأجزاء C#‎ فقط، وإلى PostgreSQL 18 لاختبارات التطبيق فقط.

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm build --web
```

دون `--web` يبني `pnpm build` مشاريع C#‎ أيضًا.

## شاهد المكتبة

يكتب `pnpm build --web` موقع المكتبة في `docs/library/dist/site`. افتحه بأي خادم ملفات:

```sh
npx --yes http-server docs/library/dist/site -p 8080
```

ثم افتح `http://localhost:8080/ar/index.html`.

## قبل أن ترفع عملك

```sh
pnpm check
pnpm test
pnpm check:size
pnpm check:packages
```

| الأمر | ما يفعله |
| --- | --- |
| `pnpm check` | أسلوب الشيفرة والأنواع وقواعد التصميم والأسماء والرخص |
| `pnpm test` | اختبارات الدوال والمكونات في متصفح |
| `pnpm check:size` | أحجام التنزيل مقابل حدودها |
| `pnpm check:packages` | يصنع الحزم ويثبتها في مجلد فارغ خارج المستودع ويستخدمها |
| `pnpm check:visual` | صور قبل تغييرك وبعده |

## أين الأشياء

- المكوّن: أنماطه في `src/Lozema.Core/components/`، وReact في `src/Lozema.React/`، واختباراته في `tests/browser/`.
- صفحته في المكتبة: `docs/library/site/`.
- هذه الأدلة: `docs/guides/ar` و`docs/guides/en`. ويُصنع الموقع من الملفات نفسها.

تفاصيل كل فحص في [docs/development](../../development/README.md).
