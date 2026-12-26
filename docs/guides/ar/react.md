# مكونات React

اللغة والحقول والأيقونات وجدول البيانات في تطبيق React.

## أخبر المكونات باللغة

ضع `LozemaProvider` مرة واحدة حول التطبيق. كل مكوّن داخله يتحدث بهذه اللغة ويكتب الأرقام والتواريخ بها. دونه تتحدث المكونات بالعربية.

```tsx
import { LozemaProvider, Toasts } from '@lozema/react';
import type { ReactNode } from 'react';

export const Frame = ({ children }: { children: ReactNode }) => (
  <LozemaProvider language="en" digits="latn" dates={{ weekStart: 0, timeZone: 'Asia/Riyadh' }}>
    {children}
    <Toasts />
  </LozemaProvider>
);
```

يعرض `Toasts` الرسائل القصيرة ويخبر بها قارئات الشاشة. ضعه في الصفحة مرة واحدة.

### المظهر والاتجاه أيضًا

يأخذ `ThemeProvider` كل ما يأخذه `LozemaProvider`، ويكتب كذلك `lang` و`dir` والمظهر والكثافة على الصفحة. لا يحتاج تطبيق بلا خادم إلى غيره. ومع `part` يرسم صندوقًا بمظهر خاص به.

```tsx
import { ThemeProvider } from '@lozema/react/shell';
import type { ReactNode } from 'react';

export const Whole = ({ children }: { children: ReactNode }) => (
  <ThemeProvider language="en" theme="device" density="compact">{children}</ThemeProvider>
);
```

اكتب القيم نفسها في `index.html`، حتى لا تومض الصفحة قبل أن يبدأ React.

## إطار التطبيق

يرسم `AppShell` الشريط العلوي والقائمة الجانبية ودرج الهاتف والبحث السريع والإشعارات حول صفحاتك. ويسلّم `onNavigate` الرابط إلى مكتبة التنقل عندك.

```tsx
import { AppShell, type ShellSection } from '@lozema/react/shell';
import type { ReactNode } from 'react';

const menu: ShellSection[] = [
  { id: 'start', icon: 'chart', pages: [{ id: 'dashboard', name: 'Dashboard', icon: 'chart', href: '/' }] },
  { id: 'sales', title: 'Sales', icon: 'cart', pages: [{ id: 'orders', name: 'Orders', icon: 'cart', href: '/orders' }] },
];

export function Pages({ page, open, children }: { page: string; open: (href: string) => void; children: ReactNode }) {
  return (
    <AppShell
      menu={menu}
      current={page}
      onNavigate={(href, event) => {
        event.preventDefault();
        open(href);
      }}
    >
      {children}
    </AppShell>
  );
}
```

ضعه مرة واحدة حول مكتبة التنقل. القائمة لا تحمي شيئًا: الخادم يفحص كل صفحة.

## خذ ما تحتاج إليه فقط

المكونات الشائعة في `@lozema/react`. لكل مجموعة كبيرة ملف خاص، وبعضها يحتاج إلى ملف أنماط ثانٍ.

| الاستيراد | ما فيه | ملف الأنماط إلى جانب `styles.css` |
| --- | --- | --- |
| `@lozema/react` | الأزرار والحقول والاختيارات والتواريخ والنوافذ والرسائل والتبويبات والنماذج | - |
| `@lozema/react/content` | البطاقات والقوائم والأقسام القابلة للطي والنشاط | - |
| `@lozema/react/shell` | إطار التطبيق والمظهر والروابط | - |
| `@lozema/react/simple-table` | جدول وبطاقات وصفحات قائمة | `@lozema/core/simple-table.css` |
| `@lozema/bridge/record-grid` | سجلات في أعمدة يرتّبها الناس، على جدول البيانات | `@lozema/bridge/grid.css` |
| `@lozema/react/kanban` | بطاقات في أعمدة | `@lozema/core/kanban.css` |
| `@lozema/react/charts` | رسوم الخطوط والأعمدة والأرقام الرئيسية | `@lozema/core/charts.css` |
| `@lozema/react/advanced-forms` | الهاتف والوسوم والمنزلق واللون والأيقونة | `@lozema/core/advanced-forms.css` |
| `@lozema/react/advanced-choices` | الاختيار من شجرة، وقائمتا النقل، وبناء المرشحات | `@lozema/core/advanced-forms.css` |
| `@lozema/react/rich-text` | محرر النص المنسق | `@lozema/core/rich-text.css` |
| `@lozema/react/event-calendar` | السجلات في شهر | `@lozema/core/event-calendar.css` |
| `@lozema/react/advanced-charts` | الحلقة والمقياس والقمع وشريط الحصص | `@lozema/core/charts.css` و`@lozema/core/advanced-data.css` |
| `@lozema/react/advanced-records`، `grid-tools`، `grid-import`، `pivot-table`، `record-picker`، `image-manager` | أجزاء للصفحات كثيرة البيانات | `@lozema/core/advanced-data.css` |
| `@lozema/react/special-charts` | التدفق بين المجموعات، وخريطة الأجزاء، والرسم القطبي، واختيار فترة على رسم | `@lozema/core/special-charts.css` |
| `@lozema/react/diagram` | الخطوات والخطوط بينها، للقراءة أو للتعديل | `@lozema/core/diagram.css` |
| `@lozema/react/tour` | جولة في صفحة جديدة | `@lozema/core/tour.css` |
| `@lozema/react/conditions` | الشروط بلا مكوّن: معايير للخادم، وكل شرط في جملة. وهي في `advanced-choices` أيضًا | - |
| `@lozema/react/dynamic-dates` | فترات تتحرك مع التقويم. يقرؤها الخادم بالصنف `DateRule` من حزمة C# | - |
| `@lozema/react/filter-set` | فلاتر يختارها المستخدم، للتضمين والاستبعاد | `@lozema/core/filter-set.css` |
| `@lozema/react/messages` | رسائل الصفحة كلها في مكان واحد، تقود إلى حقولها. يرسلها الخادم بالصنف `PageMessages` من حزمة C# | `@lozema/core/messages.css` |
| `@lozema/react/work-dialog` | نافذة يحركها الشخص ويغير حجمها ويملأ بها الشاشة | `@lozema/core/work-dialog.css` |
| `@lozema/react/record-marks` | مسودة ومقفل ومعلَّم ومفضل وحالات وحدتك، بالشكل نفسه في كل مكان | `@lozema/core/record-marks.css` |
| `@lozema/react/business-charts` | رسوم التقارير: أعمدة وخطوط بمحورين وأهداف، ورسم الشلال، والأداء مقابل الهدف، والنقاط والفقاعات | `@lozema/core/charts.css` و`@lozema/core/business-charts.css` |
| `@lozema/react/view-content` | محتوى العرض المحفوظ: يُكتب نصًا للخادم ويُقرأ بأمان | - |
| `@lozema/react/formula` | معادلات من الحقول والدوال. يحسبها الخادم بالصنف `Formula` من حزمة C# | `@lozema/core/formula.css` |
| `@lozema/react/file-manager` | مجلدات وملفات على الخادم، انظر `MapLozemaFiles` في [دليل C#](csharp.md) | `@lozema/core/file-manager.css` |
| `@lozema/react/document-viewer` | ملفات PDF والصور والنصوص، ومحتوى ملفات Word وExcel وPowerPoint | `@lozema/core/document-viewer.css` |

## الحجم

تترك أدوات البناء ما لم تستورده. هذه الأحجام بعد ضغط gzip ودون React:

| ما يستخدمه التطبيق | الحجم |
| --- | --- |
| دالة واحدة من الأساس | 2 كيلوبايت |
| زر واحد | 7 كيلوبايت |
| نموذج بخمسة أنواع من الحقول | 15 كيلوبايت |
| كل ما في `@lozema/react` | 37 كيلوبايت |

كلمات اللغتين جزء من كل حجم. محرر النص المنسق أكبر الملفات بفارق كبير، نحو 140 كيلوبايت. حمّله فقط في الصفحة التي تحتاج إليه.

## نموذج

يربط `Field` الاسم والتلميح والخطأ بالحقل الذي داخله. القيم بيانات دائمًا: رقم أو `null`، ويوم مثل `2026-12-24`.

```tsx
import { Button, DatePicker, Field, MoneyInput } from '@lozema/react';
import { useState } from 'react';

export function PriceForm({ onSave }: { onSave: (price: number, from: string) => void }) {
  const [price, setPrice] = useState<number | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        setTried(true);
        if (price !== null && from !== null) onSave(price, from);
      }}
    >
      <Field label="Price" required error={tried && price === null ? 'Enter the price' : undefined}>
        <MoneyInput currency="SAR" min={0} value={price} onChange={setPrice} />
      </Field>
      <Field label="Valid from" required error={tried && from === null ? 'Choose a day' : undefined}>
        <DatePicker value={from} onChange={setFrom} />
      </Field>
      <Button type="submit" variant="main">Save</Button>
    </form>
  );
}
```

السعر المكتوب `١٢٥٠` يصل رقمًا: `1250`.

## الأيقونات

```tsx
import { Icon, IconButton } from '@lozema/react';

export const Tools = () => (
  <p>
    <Icon name="box" /> Products <IconButton icon="edit" label="Edit the product" />
  </p>
);
```

الأيقونة زينة. النص بجانبها أو `label` الزر هو الذي يحمل الاسم. يعرض TypeScript أسماء كل الأيقونات.

للأيقونات الأساسية، وهي 57، أسماء: `<Button icon="plus">`. ولموضوعات الوحدات 283 أيقونة أخرى للمال والأشخاص والمخزون والنقل والأماكن والإنتاج والصحة. استورد ما تعرضه فقط، وتترك أداة البناء الباقي:

```tsx
import { Button } from '@lozema/react';
import { truck, wallet } from '@lozema/core/icons';

export const Actions = () => (
  <>
    <Button icon={truck}>Ship</Button>
    <Button icon={wallet}>Pay</Button>
  </>
);
```

أيقونتك الخاصة مسار واحد على شبكة من 24. أضف `turns: true` لما يشير إلى اتجاه القراءة، فينعكس في العربية:

```tsx
import type { IconDrawing } from '@lozema/core';

export const gate: IconDrawing = { name: 'farm.gate', path: 'M4 6v12M20 6v12M4 9h16M4 15h16' };
```

- إذا جاء الاسم من البيانات فإن `registerIcons([truck, gate])` تعرّف هذه الأيقونات، وتعيدها `findIcon(name)`. وكلتاهما من `@lozema/core/icon-names`.
- يعرض `IconPicker` المكتبة بالخاصية `groups={iconGroups}` من `@lozema/core/icon-library`. في هذا الملف كل الأيقونات بكلماتها العربية والإنجليزية.
- على الخادم ترسم `LozemaIcons.Of("truck")` أي أيقونة من المكتبة، وتضيف `LozemaIcons.Add("farm.gate", path)` أيقونتك.

## سجلات في جدول البيانات

يعرض `RecordGrid` سجلات في أعمدة يرتّبها الناس. الصفحة أو خادمها يحتفظ بالصفوف ويرتّبها ويقسمها إلى صفحات، وضع أسفلها `Pager` من `@lozema/react/simple-table`. الحزم المطلوب تثبيتها هي حزم القسم التالي.

```tsx
import '@lozema/bridge/grid.css';
import { RecordGrid } from '@lozema/bridge/record-grid';
import type { TableSort } from '@lozema/react/simple-table';
import { useState } from 'react';

interface Order { id: number; customer: string; total: number }

export function Orders({ rows, open }: { rows: Order[]; open: (order: Order) => void }) {
  const [sort, setSort] = useState<TableSort>({ column: 'customer', isDown: false });
  const sorted = rows.toSorted((a, b) => (sort.isDown ? -1 : 1) * (sort.column === 'total' ? a.total - b.total : a.customer.localeCompare(b.customer)));
  return (
    <RecordGrid
      label="Orders"
      rows={sorted}
      sort={sort}
      onSort={setSort}
      onOpen={open}
      columns={[
        { id: 'customer', title: 'Customer', cell: row => row.customer, sortable: true, width: 240 },
        { id: 'total', title: 'Total', cell: row => row.total.toFixed(2), sortable: true, number: true },
      ]}
    />
  );
}
```

تحدد `busy` و`error` مع `onRetry` و`empty` ما يظهر عندما تكون الصفوف في الطريق، وعندما لا تصل، وعندما لا توجد.

## جدول البيانات

الجدول هو SleekGrid، حزمة مفتوحة برخصة MIT لقوائم من آلاف الصفوف. تعطيه `@lozema/bridge` شكل لوزيما والأسماء لقارئات الشاشة والترتيب بلوحة المفاتيح والكتابة من اليمين.

```sh
npm install ./packages/lozema-bridge-0.1.0.tgz ./packages/lozema-core-0.1.0.tgz ./packages/lozema-react-0.1.0.tgz @serenity-is/sleekgrid@10.19.0
npm install --save-dev @serenity-is/domwise@10.19.0
```

يجلب الأمر الثاني أنواعًا يحتاج إليها الجدول ولا يذكرها بنفسه.

```tsx
import '@lozema/bridge/grid.css';
import { adaptGrid } from '@lozema/bridge';
import { Grid, type Column } from '@serenity-is/sleekgrid';
import { useEffect, useRef } from 'react';

interface City { id: number; name: string; people: number }
const columns: Column<City>[] = [
  { id: 'name', field: 'name', name: 'City', width: 200 },
  { id: 'people', field: 'people', name: 'People', width: 120, cssClass: 'align-right' },
];

export function Cities({ rows }: { rows: City[] }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = new Grid<City>(place.current!, rows, columns, { enableColumnReorder: false });
    adaptGrid(grid);
    return () => grid.destroy();
  }, [rows]);
  return <div ref={place} aria-label="Cities" style={{ blockSize: '20rem' }} />;
}
```

يقرأ الجدول اتجاه الصفحة عند إنشائه. يكتب `ThemeProvider` قيمة `dir` قبل أن تعمل effects التي داخله. ودونه غيّر `dir` على العنصر الجذر قبل أن تنشئ الجدول من جديد، لا داخل effect. يعرض [ProductGrid.tsx](../../../examples/react-app/src/ProductGrid.tsx) الترتيب والصيغ وتغيير اللغة.

## الرسم على الخادم

يمكن رسم مكونات `@lozema/react` بالدالة `renderToString`، وهناك فحص يفعل ذلك. لم تُجرَّب الأطر التي فيها مكونات خادم. ستحتاج إلى `'use client'` في أول الملف الذي يستخدم لوزيما، لأن الحزم لا تحملها.

## ما يأتي معها

| الحزمة | تثبّت | يجلب تطبيقك |
| --- | --- | --- |
| `@lozema/core` | لا شيء | لا شيء |
| `@lozema/react` | `@lozema/core` | `react` و`react-dom` |
| `@lozema/bridge` | `@lozema/core` | `@serenity-is/sleekgrid` للجدول |

الملفات مصغّرة، وليس معها خرائط المصدر بعد.
