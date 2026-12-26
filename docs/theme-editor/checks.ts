import { formatNumber } from '@lozema/core';
import type { Measured } from './contrast';
import { nameProblem, type Draft } from './theme';

export interface Check {
  id: string;
  /** `wrong` ones keep the theme from being exported, `weak` ones are for a person to decide. */
  is: 'good' | 'weak' | 'wrong';
  words: [ar: string, en: string];
}
/** A length in pixels, for a letter size of 16. */
export const pixels = (value: string): number => Number.parseFloat(value) * (/r?em$/.test(value) ? 16 : 1);

/** What a theme has to keep, beside the limits of each value. `sizes` are all values with the changes in them. */
export const checksOf = (draft: Draft, pairs: readonly Measured[], sizes: Readonly<Record<string, string>>): Check[] => {
  const px = (key: string) => pixels(sizes[key] ?? '');
  const figure = (value: number, language: 'ar' | 'en') => formatNumber(value, { language }, { maximumFractionDigits: 2 });
  const hard = pairs.filter(pair => pair.weak && pair.required).length;
  const check = (id: string, isGood: boolean, good: Check['words'], bad: Check['words'], otherwise: 'weak' | 'wrong' = 'weak'): Check => ({ id, is: isGood ? 'good' : otherwise, words: isGood ? good : bad });
  const rising = (keys: readonly string[]) => keys.every((key, i) => i === 0 || px(keys[i - 1]!) <= px(key));
  const smallest = Math.min(...['caption-size', 'nav-section-size', 'code-size', 'body-size'].map(px));
  const touch = Math.min(px('control-height@touch'), px('menu-item@touch'));
  return [
    check('name', nameProblem(draft.id) === null, ['اسم المظهر صالح.', 'The name of the theme is valid.'], ['اسم المظهر غير صالح أو محجوز.', 'The name of the theme is not valid or belongs to Lozema.'], 'wrong'),
    check('contrast', hard === 0, ['كل الألوان المستخدمة معًا سهلة القراءة.', 'All colors that are used together are easy to read.'], [`عدد أزواج الألوان الصعبة القراءة: ${figure(hard, 'ar')}`, `Pairs of colors that are hard to read: ${figure(hard, 'en')}`]),
    check('small-text', smallest >= 12, ['لا يوجد نص أصغر من 12 بكسل.', 'No text is smaller than 12 pixels.'], [`أصغر نص حجمه ${figure(smallest, 'ar')} بكسل. لا تنزل عن 12.`, `The smallest text has ${figure(smallest, 'en')} pixels. Do not go below 12.`]),
    check('titles', rising(['caption-size', 'body-size', 'section-size', 'dialog-title-size', 'page-title-size']), ['كل عنوان أكبر مما تحته.', 'Every title is at least as large as the level below it.'], ['عنوان أصغر من المستوى الذي تحته، فيصعب فهم ترتيب الصفحة.', 'A title is smaller than the level below it, so the order of the page is hard to see.']),
    check('spaces', rising(['1', '1-5', '2', '2-5', '3', '3-5', '4', '5', '6', '7', '8', '9', '10', '12', '14'].map(step => `space-${step}`)), ['درجات المسافات مرتبة من الأصغر إلى الأكبر.', 'The steps of space grow from one to the next.'], ['درجة مسافات أصغر من التي قبلها.', 'A step of space is smaller than the one before it.']),
    check('density', rising(['control-height@compact', 'control-height@regular', 'control-height@touch']) && rising(['row-compact', 'row-comfortable', 'row-touch']), ['الكثافات مرتبة: مضغوطة ثم عادية ثم لمس.', 'The densities are in order: compact, regular, touch.'], ['كثافة أضيق من التي يجب أن تكون أصغر منها.', 'A density is smaller than the one that should be below it.']),
    check('touch', touch >= 44, ['ما يُضغط بالإصبع ارتفاعه 44 بكسل على الأقل.', 'What a finger presses is at least 44 pixels high.'], [`على شاشة اللمس يوجد ارتفاع ${figure(touch, 'ar')} بكسل. الموصى به 44.`, `On a touch screen something is ${figure(touch, 'en')} pixels high. 44 is recommended.`]),
    check('focus', px('focus-width') >= 2, ['حلقة التركيز سمكها 2 بكسل على الأقل.', 'The focus ring is at least 2 pixels wide.'], ['حلقة التركيز أرفع من 2 بكسل، فيصعب أن يراها من يستخدم لوحة المفاتيح.', 'The focus ring is thinner than 2 pixels, which is hard to see for people who use the keyboard.']),
    check('motion', px('motion-base') <= 500 && px('motion-fast') <= px('motion-base'), ['الحركة قصيرة ولا تؤخر العمل.', 'Movements are short and do not hold anybody up.'], ['الحركة أطول من نصف ثانية، أو السريعة أبطأ من العادية.', 'Movements take more than half a second, or the fast one is slower than the usual one.']),
  ];
};
