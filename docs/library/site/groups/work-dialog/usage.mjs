export const usage = {
  WorkDialog: {
    when: ['لعمل يطول داخل نافذة ويحتاج الشخص معه إلى رؤية الصفحة خلفها، مثل الرد على عميل أو مقارنة طلب بقائمته.', 'For longer work in a dialog during which people want to see the page behind it, such as answering a customer or comparing an order with its list.'],
    not: ['لمهمة قصيرة تكفي `Dialog`. وإن كان على الشخص أن يستعمل الصفحة والتفاصيل معًا فاستخدم `SidePanel` المثبتة أو `Splitter`.', 'A short task only needs `Dialog`. When people have to use the page and the details at once, take a pinned `SidePanel` or a `Splitter`.'],
    keys: [['Arrow keys', 'على العنوان تحرك النافذة، وعلى الركن تغير حجمها.', 'On the title they move the dialog, on the corner they change its size.'], ['Shift+Arrow keys', 'خطوات أكبر.', 'Larger steps.'], ['Home', 'على العنوان: يعيدها إلى الوسط وحجمها الأول.', 'On the title: back to the middle and to the first size.'], ['Escape', 'أثناء السحب يلغيه. وإلا يغلق النافذة، ويسأل أولًا عما لم يُحفظ.', 'Ends a pull and takes it back. Otherwise closes the dialog, and asks first about what is not saved.']],
    reader: ['العنوان والركن زران لكل منهما شرح. وبعد كل خطوة يُقرأ المكان الجديد أو الحجم الجديد.', 'The title and the corner are buttons with an explanation. After each step the new place or size is read out.'],
    arabic: ['الركن في أسفل اليسار، والأسهم تحرك في اتجاهها المرئي.', 'In Arabic the corner is at the lower left. The arrow keys move the way they point.'],
    anatomy: [['title', 'العنوان، وهو مقبض التحريك. النقر المزدوج يملأ الشاشة.', 'The title, which is the handle for moving. A double press fills the screen.'], ['canFill', 'زر ملء الشاشة والعودة إلى الحجم السابق.', 'The button for the whole screen and back.'], ['corner', 'ركن تغيير الحجم.', 'The corner that changes the size.'], ['footer', 'الأزرار.', 'The buttons.']],
    responsive: ['على الهاتف تملأ الشاشة، ولا يظهر مقبض ولا زر للحجم. وإذا صغرت نافذة المتصفح بقيت كلها داخلها.', 'On a phone it fills the screen without handles. When the window of the browser becomes smaller, the whole dialog stays inside it.'],
    performance: ['ملف مستقل صغير. ما في النافذة لا يُرسم من جديد عند ملء الشاشة، فيبقى ما كُتب.', 'A small file of its own. Filling the screen keeps what stands inside, so nothing typed is lost.'],
    right: [['مرر `dirty` عندما يوجد ما لم يُحفظ، فيأتي السؤال من كل طرق الإغلاق.', 'Set `dirty` while something is unsaved: every way of closing then asks.'], ['اختر `minSize` بحيث تبقى الحقول مقروءة.', 'Choose a `minSize` in which the fields can still be read.']],
    wrong: [['لا تجعل كل نافذة قابلة للتحريك. معظم النوافذ قصيرة ولا تحتاج إليه.', 'Do not make every dialog movable. Most are short and do not need it.']],
    limits: [['ما خلف النافذة يُرى ولا يُستعمل. ولا يُحفظ مكانها بعد إغلاقها.', 'What is behind it can be seen but not used. Its place is not kept after it closes.']],
    near: 'Dialog SidePanel RecordPanel Splitter',
  },
};
