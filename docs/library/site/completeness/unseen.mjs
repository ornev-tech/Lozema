/* Why a value of a property has no picture of its own. It still counts as not shown.
   The key is the property, or the page and the property when the reason holds for that page only. */
export const unseen = {
  level: ['الشكل نفسه. يتغير رقم العنوان فقط، ليطابق ترتيب العناوين في الصفحة لقارئ الشاشة.', 'Same look. Only the level of the heading changes, so that it fits the order of headings on the page for a screen reader.'],
  'Tabs.activation': ['الشكل نفسه. يتغير ما يفعله السهم: يفتح التبويب فورًا، أو ينتظر Enter.', 'Same look. What an arrow key does changes: it opens the tab at once, or waits for Enter.'],
  'Scheduler.step': ['الشكل نفسه. يتغير فقط كم دقيقة ينتقل الموعد في كل خطوة.', 'Same look. Only the minutes that an event moves in one step change.'],
  'PasswordInput.autoComplete': ['الشكل نفسه. تتغير فقط الكلمة التي يقترحها برنامج حفظ كلمات المرور.', 'Same look. Only what a password manager suggests changes.'],
};
export const reasonFor = (page, property) => unseen[`${page}.${property}`] ?? unseen[property] ?? null;
