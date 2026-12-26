export const usage = {
  ProductTour: {
    when: ['لصفحة جديدة أو تغيير كبير فيها، مرة واحدة لكل شخص، مع زر يعيدها.', 'For a new page or a large change in it, once for each person, with a button that brings it back.'],
    not: ['لشرح حقل واحد استخدم التلميح تحته أو `Tooltip`، ولخبر عن جديد `Callout`.', 'To explain one field use the hint below it or `Tooltip`, to tell what is new `Callout`.'],
    keys: [['Tab', 'بين أزرار الخطوة فقط.', 'Only between the buttons of the step.'], ['Enter', 'الزر المركَّز: التالي في البداية.', 'The focused button: Next at the start.'], ['ArrowLeft ArrowRight', 'الخطوة السابقة أو التالية في اتجاه السهم.', 'The step before or after, in the direction of the arrow.'], ['Escape', 'يخرج من الجولة.', 'Leaves the tour.']],
    reader: ['نافذة باسم خطوتها. تُقرأ كل خطوة عند ظهورها، ويعود التركيز في النهاية إلى حيث كان.', 'A dialog named after its step. Each step is read when it appears, and at the end the focus goes back to where it was.'],
    arabic: ['تقف الكلمات في جهة بداية القراءة، والسهم الأيسر يذهب إلى التالي.', 'The words stand at the side where reading starts, and in Arabic the left arrow goes to the next step.'],
    anatomy: [['light', 'ما يُشرح يبقى مضيئًا، وما حوله معتم ولا يعمل.', 'What is explained stays bright. The rest is dark and does not react.'], ['words', 'عنوان وجملة أو جملتان.', 'A title and one or two sentences.'], ['foot', 'رقم الخطوة، والتخطي والسابق والتالي.', 'The number of the step, and skip, back and next.']],
    responsive: ['على الهاتف تأخذ الكلمات عرض الشاشة في الأسفل، أو في الأعلى حين يكون الهدف تحتها.', 'On a phone the words take the width of the screen at the bottom, or at the top when the target would be under them.'],
    performance: ['لا يحمَّل شيء على الصفحة ما دامت الجولة مغلقة.', 'Nothing runs in the page while the tour is closed.'],
    right: [['استخدم `useTour` ليُفتح مرة واحدة في كل متصفح. لتذكّره مع الحساب احفظه في الخادم عند `onClose`.', 'Use `useTour` to open it once in each browser. To remember it with the account, store it on the server in `onClose`.']],
    wrong: [['لا تجعلها أكثر من خمس خطوات. ما يحتاج شرحًا طويلًا يحتاج صفحة أوضح.', 'Do not make it longer than five steps. What needs a long explanation needs a clearer page.']],
    limits: [['لا يستطيع أحد استخدام الصفحة أثناء الجولة.', 'Nobody can use the page while the tour is open.'], ['لا تنتقل بين الصفحات. ابدأ جولة أخرى في الصفحة الأخرى.', 'It does not go from page to page. Start another tour on the other page.']],
    near: 'Tooltip Callout Dialog',
  },
};
