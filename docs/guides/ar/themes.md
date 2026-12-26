# المظاهر

اختر مظهرًا، أو اتبع إعداد الجهاز، أو استخدم ألوان علامتك.

## المظاهر الستة

| `data-lz-theme` | الاسم |
| --- | --- |
| `azure-accessible` | هالي بلو، وهو الأصل |
| `haly` | هالي تيل |
| `haly-red` | هالي ريد |
| `lozema-white` | هالي وايت |
| `azure-classic` | هالي بلو كلاسيك |
| `azure-dark` | هالي بلو دارك |

`contrast` وضع تباين عالٍ يشغّله الشخص فوق أي مظهر. الأسماء في العمود الأول محفوظة للأشخاص، لذلك لا تتغير أبدًا.

## تغيير المظهر

```ts
import { isThemeId, shownTheme, type ThemeChoice } from '@lozema/core';

export function show(choice: ThemeChoice) {
  const deviceIsDark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.lzTheme = shownTheme(choice, deviceIsDark);
}

const saved = localStorage.getItem('my-theme');
show({ theme: isThemeId(saved) ? saved : 'azure-accessible' });
```

لا تحفظ لوزيما الاختيار عنك إلا في إطار الصفحة الجاهز. كل المظاهر في ملف أنماط واحد، فلا يحتاج التغيير إلى تنزيل.

## ألوانك

الطريقة السريعة تغيّر رموزًا قليلة فوق مظهر. يجب أن يكون المحدِّد أقوى من محدِّد المظهر، فاذكر العنصر الجذر ومعه صنف أو خاصية من عندك.

```css
:root.own-theme {
  --lozema-action-bg: #5b3aa8;
  --lozema-action-bg-hover: #4a2e8c;
}
```

الطريقة المتأنية هي محرر المظهر في مكتبة المكونات:

1. افتح «محرر المظهر» واختر المظهر الذي تبدأ منه. تعمل دائمًا على نسخة.
2. سمِّها وغيّر الألوان. تقيس الصفحة كل زوج من نص وخلفية وتذكر ما تصعب قراءته.
3. صدّر ملف CSS، وحمّله بعد `@lozema/core/styles.css`، واكتب اسمه في `data-lz-theme`.

```css
@import "@lozema/core/styles.css";
@import "./my-theme.css";
```

## قواعد

- غيّر الرموز، لا أصناف المكونات. الأصناف التي تبدأ بـ `lz-` قد تتغير مع إصدار جديد.
- يحتاج النص إلى تباين 4.5 إلى 1، والنص الكبير وحدود الحقول إلى 3 إلى 1.
- انظر إلى ألوانك بالعربية والإنجليزية، وفي حالات المرور والتركيز والاختيار والتعطيل.
