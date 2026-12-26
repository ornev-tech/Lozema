# البدء

تعطي لوزيما تطبيقك شكله وأجزاءه: الألوان والخطوط والحقول والنوافذ والجداول والرسوم، بالعربية والإنجليزية. يمكنك استخدامها دون خادم لوزيما ودون قاعدة بياناتها ودون تطبيق الإدارة.

## ما تحتاج إليه

- Node 22 أو أحدث.
- React 19 إذا استخدمت مكونات React. الأنماط والأيقونات ودوال النصوص تعمل دون React.
- متصفح من هذه القائمة أو أحدث: Chrome وEdge 120، وFirefox 128، وSafari 17.

## الحزم غير منشورة بعد

لا توجد حزمة للوزيما على npm. إلى أن يصدرها المالك، اصنع الحزم بنفسك من المصدر. لا تثبّت من npm حزمة اسمها `@lozema/...`، فلن تكون من هذا المشروع.

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm packages
```

يبني الأمر الأخير المكتبة ويكتب ثلاثة ملفات في `artifacts/packages`.

| الملف | ما فيه |
| --- | --- |
| `lozema-core-0.1.0.tgz` | الأنماط وستة مظاهر والخطوط والأيقونات ودوال النصوص والتواريخ |
| `lozema-react-0.1.0.tgz` | مكونات React |
| `lozema-bridge-0.1.0.tgz` | شكل جدول البيانات والعمل فيه بلوحة المفاتيح |

## تثبيتها في تطبيقك

انسخ الملفات إلى مجلد `packages` في تطبيقك، ثم شغّل:

```sh
npm install ./packages/lozema-core-0.1.0.tgz ./packages/lozema-react-0.1.0.tgz react react-dom
```

ثبّت حزمة الأساس وحزمة React بأمر واحد. تحتاج إحداهما إلى الأخرى، ولولا ذلك لبحث npm عن الناقصة على الإنترنت.

## اضبط اللغة والاتجاه والمظهر

مكانها العنصر الجذر. اكتبها في HTML حتى لا يتحرك شيء عند فتح الصفحة.

```html
<html lang="ar" dir="rtl" data-lz-theme="azure-accessible">
```

للإنجليزية اكتب `lang="en" dir="ltr"`.

## اعرض أول مكوّن

```tsx
import '@lozema/core/styles.css';
import { Button, Field, LozemaProvider, TextInput } from '@lozema/react';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  const [name, setName] = useState('');
  return (
    <LozemaProvider language="ar">
      <Field label="الاسم" required>
        <TextInput value={name} onChange={setName} />
      </Field>
      <Button variant="main">حفظ</Button>
    </LozemaProvider>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

## مثال كامل

[examples/react-app](../../../examples/react-app/README.md) تطبيق صغير فيه نموذج وجدول من 400 صف ورسم بياني واللغتان وكل المظاهر. تثبّته فحوص هذا المستودع من الحزم في مجلد فارغ وتستخدمه في متصفح مع كل تغيير.

التالي: [مكونات React](react.md)، [المظاهر](themes.md)، [العربية والكتابة من اليمين](arabic-rtl.md).
