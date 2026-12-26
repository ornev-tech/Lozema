# الاختبار

فحوص لوزيما، وكيف تختبر تطبيقًا يستخدمها.

## فحوص لوزيما

| الأمر | يحتاج إلى | يجد |
| --- | --- | --- |
| `pnpm test:unit` | لا شيء | نتائج خاطئة من الدوال |
| `pnpm test:browser` | Chromium | سلوكًا خاطئًا وأخطاء إتاحة الوصول وتحركًا إلى الجانب |
| `pnpm check:visual` | Chromium | تغييرات تُرى |
| `pnpm check:speed` | Chromium | استجابة بطيئة للضغط |
| `pnpm check:packages` | Chromium والإنترنت | حزمًا تعمل هنا فقط |
| `pnpm test:app` | ‎.NET 10 وPostgreSQL 18 | أخطاء تطبيق الإدارة |

شغّل ملفًا واحدًا أثناء عملك:

```sh
pnpm exec vitest run --project browser tests/browser/actions.test.ts
```

Firefox ومحرك Safari:

```sh
pnpm exec playwright install firefox webkit
LZ_BROWSER=firefox pnpm test:browser
```

## اختبر تطبيقًا يستخدم لوزيما

ابحث عن الأجزاء بما يراه الشخص أو يسمعه: الدور والاسم. الأصناف التي تبدأ بـ `lz-` قد تتغير.

```js
await page.getByRole('textbox', { name: 'Price' }).fill('1250');
await page.getByRole('button', { name: 'Save' }).click();
await page.getByText('Product saved').waitFor();
```

يختبر [application.mjs](../../../tests/packages/application.mjs) تطبيقًا كاملًا بهذه الطريقة، باللغتين وفي كل المظاهر.

## ما يفعله الاختبار الجيد

- يستخدم المكوّن في متصفح حقيقي، لا في نسخة من المتصفح في الذاكرة.
- يفحص العربية والإنجليزية.
- ينتظر حدوث شيء، ولا ينتظر عددًا من الثواني.
- رآه أحد يفشل.

## ما لا يغطيه أي اختبار هنا

الهواتف الحقيقية، وقارئات الشاشة في أيدي الأشخاص، والورق من طابعة حقيقية. يقول [ACCESSIBILITY-AND-SPEED.md](../../ACCESSIBILITY-AND-SPEED.md) ما قيس وكيف.
