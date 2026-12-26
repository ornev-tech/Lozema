# نظام التصميم

الرموز والمقاسات والقواعد التي تجعل كل الصفحات تطبيقًا واحدًا.

## الرموز

الرمز قيمة لها اسم، مثل `--lozema-bg-surface`. تستخدم المكونات الرموز فقط، ولا تستخدم لونًا أو قياسًا ثابتًا، فيصل تغيير رمز واحد إلى كل شيء. اجعل أنماطك كذلك.

```css
.my-panel {
  padding: var(--lozema-space-4);
  border: 1px solid var(--lozema-border-subtle);
  border-radius: var(--lozema-radius-lg);
  background: var(--lozema-bg-surface);
  color: var(--lozema-text-primary);
}
```

| المجموعة | أمثلة | المكان |
| --- | --- | --- |
| الألوان حسب الدور | `bg-*`، `text-*`، `border-*`، `action-*`، `success-*`، `danger-*`، `chart-*` | `src/Lozema.Core/themes/` |
| المسافات | من `space-1` (4 بكسل) إلى `space-12` (48 بكسل) | `tokens/scale.css`، `tokens/layout.css` |
| الخط | `body-size`، `section-size`، `page-title-size`، ولكل منها وزن وارتفاع سطر | `tokens/scale.css` |
| الزوايا والظلال | `radius-sm`، `radius-md`، `radius-lg`، `shadow-card`، `shadow-dialog` | `tokens/scale.css` والمظاهر |
| الحركة | `motion-fast`، `motion-base`، `motion-slow`؛ كلها صفر لمن طلب حركة أقل | `tokens/scale.css` |
| الطبقات | `layer-header`، `layer-dialog`، `layer-toast` | `tokens/scale.css` |

سمِّ اللون بدوره. `--lozema-danger-text` صحيح للخطأ في كل مظهر، أما أحمر اخترته بنفسك فلا.

## الكثافة

تضبط `data-density` على العنصر الجذر، أو على جزء من الصفحة، ارتفاع الأزرار والحقول والقوائم.

| القيمة | ارتفاع عنصر التحكم |
| --- | --- |
| `compact` | 28 بكسل |
| `regular`، وكذلك دون الخاصية | 32 بكسل |
| `touch` | 44 بكسل |

على شاشة اللمس يصبح ارتفاع كل ما ليس `compact` ‏44 بكسل تلقائيًا. لجدول البيانات خاصيته `data-grid-density`: ‏`compact` (صفوف 30 بكسل، وهي الأصل) أو `comfortable` ‏(36 بكسل).

## الخط

الحروف اللاتينية بخط Poppins، والعربية بخط IBM Plex Sans Arabic. الخطان داخل الحزمة، فلا تطلبهما أي صفحة من خادم آخر. أسطر العربية أعلى من أسطر الإنجليزية، وتتغير الرموز مع لغة النص.

## كيف تختار

- زر رئيسي واحد في كل شاشة. بقية الأفعال بالزر العادي أو الهادئ.
- النافذة لقرار قصير، واللوحة الجانبية لسجل من قائمة، والصفحة للعمل الطويل.
- لا تبيّن حالة باللون وحده. شارات لوزيما ورسائلها تحمل كلمات أو علامة أيضًا.
- لا خط تحت أي نص. تُعرف الروابط باللون والوزن.
