# العربية والكتابة من اليمين

العربية هي لغة لوزيما الأولى. والإنجليزية لغة ثانية كاملة، وليست ترجمة أضيفت لاحقًا.

## ثلاثة أشياء معًا

`lang` و`dir` و`language` في `LozemaProvider`. اضبط الثلاثة عندما يغيّر الشخص اللغة، وابدأ بـ `lang` و`dir`. وفي تطبيق React يفعل [ThemeProvider](react.md) ذلك كله.

```tsx
import { directionOf, type Language } from '@lozema/core';

export function writeLanguage(language: Language) {
  document.documentElement.lang = language;
  document.documentElement.dir = directionOf(language);
}
```

## الأنماط

اكتب البداية والنهاية، ولا تكتب اليمين واليسار. عندها تخدم قاعدة واحدة الاتجاهين.

```css
.my-note {
  margin-inline-start: var(--lozema-space-2);
  padding-block: var(--lozema-space-1);
  border-inline-start: 2px solid var(--lozema-accent);
  text-align: start;
}
```

الأيقونات التي تشير إلى جهة، كالسهم، تقلبها لوزيما. أما أيقونات الأشياء، كالطابعة، فتبقى كما هي.

## النص المختلط

اسم بحروف لاتينية داخل جملة عربية قد ينقل النقطة أو القوس المجاور. ضع النص الآتي من الأشخاص أو البيانات داخل `<bdi>`.

```tsx
export const Owner = ({ name }: { name: string }) => (
  <p>أنشأ الطلب <bdi>{name}</bdi>.</p>
);
```

تُكتب أرقام الهاتف والبريد الإلكتروني والرموز من اليسار إلى اليمين في اللغتين. حقولها تفعل ذلك من نفسها.

## الأرقام والتواريخ والمبالغ

```ts
import { formatDate, formatMoney, formatNumber, parseNumber, type Reader } from '@lozema/core';

const reader: Reader = { language: 'ar', digits: 'latn' };
export const shown = [
  formatNumber(1250.5, reader),
  formatMoney(1250, 'SAR', reader),
  formatDate('2026-12-24', reader),
];
export const typed = parseNumber('١٢٥٠');
```

- تعرض الصفحات العربية الأرقام 0-9. وتعرض `digits: 'arab'` الأرقام ٠-٩.
- التواريخ ميلادية. وتعرض `dates={{ hijri: true }}` على المزوّد تاريخ أم القرى بجانبها.
- تقبل الحقول نوعي الأرقام.

## البحث والترتيب

تعامل `normalize` و`search` في `@lozema/core` الحروف أ وإ وآ وا على أنها واحدة، وتتجاهل التشكيل، فتجد احمد كلمة أحمد. وترتب `compareTexts` حسب ترتيب اللغة. على خادم فيه PostgreSQL تعطي `ArabicSearch` النتائج نفسها؛ انظر [C# وASP.NET Core](csharp.md).

## افحص صفحتك

1. افتحها بالعربية أولًا، ثم بالإنجليزية.
2. ابحث عن نص يلامس الطرف الخطأ، وعن أسهم تشير إلى الجهة الخطأ.
3. استخدم مفاتيح الأسهم في التبويبات والقوائم والجداول: السهم الأيسر يذهب إلى ما على اليسار.
4. اجعل عرض النافذة 320 بكسل. لا يجوز أن يتحرك شيء إلى الجانب إلا جدول داخل إطاره.
