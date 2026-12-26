export const usage = {
  Kanban: {
    when: ['لسجلات تمر بمراحل، ويهم القارئ أين يقف كل منها ومتى ينتقل: طلبات الموردين، والمهام، والمرتجعات.', 'For records that pass through stages, where it matters how far each one is and when it moves on: supplier orders, tasks, returns.'],
    not: ['لمقارنة أرقام سجلات كثيرة استخدم `DataGrid`. ولمعرفة تقدم سجل واحد يكفي `StatusTracker`.', 'To compare the figures of many records use `DataGrid`. To see how far one record is, `StatusTracker` is enough.'],
    anatomy: [['columns', 'عمود لكل مرحلة، برأس ثابت فيه الاسم والعدد والحد.', 'One column for each stage. Its head stays in sight, with name, number of cards and limit.'], ['lanes', 'مسارات اختيارية تقطع الأعمدة، مثل مسار لكل شخص.', 'Optional rows across the columns, such as one for each person.'], ['above', 'سطر صغير فوق العنوان: رقم السجل.', 'A small line above the title: the number of the record.'], ['below', 'ما تحت العنوان: مبلغ أو موعد أو أشخاص.', 'What stands below the title: an amount, a date, people.'], ['itemMenu', 'قائمة البطاقة. وفيها كل نقل يفعله السحب.', 'The menu of a card. Every move that dragging does is in it.']],
    keys: [['Tab', 'ينتقل من بطاقة إلى أخرى وإلى قائمتها.', 'Goes from card to card and to its menu.'], ['Alt+up Alt+down', 'يقدّم البطاقة أو يؤخرها في عمودها.', 'Moves the card up or down in its column.'], ['Alt+next Alt+prev', 'ينقلها إلى العمود التالي أو السابق الذي يقبلها.', 'Moves it to the next or previous column that takes it.'], ['F2', 'يغيّر عنوانها.', 'Changes its title.'], ['Enter', 'يفتحها. وفي حقل البطاقة الجديدة يضيفها.', 'Opens it. In the field for a new card it adds the card.'], ['Escape', 'يترك السحب، فتعود البطاقة إلى مكانها.', 'Gives a drag up, and the card goes back.']],
    reader: ['لكل عمود عنوان وعدد، والبطاقات قائمة. ويُقرأ المكان الجديد بعد كل نقل، ويُقال لماذا رُفض نقل. ويبقى التركيز على البطاقة.', 'Each column has a heading and a number, and the cards are a list. The new place is read after every move, and why a move was refused. The focus stays on the card.'],
    arabic: ['تبدأ المراحل من اليمين، والسحب والأسهم والتمرير تتبع اتجاه القراءة. ويبقى الحد مثل 3/5 من اليسار إلى اليمين.', 'The stages start on the right. Dragging, arrows and scrolling follow the reading direction. A limit such as 3/5 stays from left to right.'],
    responsive: ['على الهاتف يملأ عمود واحد الشاشة وتمرَّر اللوحة إلى جانبها، ولا تتحرك الصفحة نفسها. وبإصبع: لمسة سريعة تمرّر، وإبقاء الإصبع يمسك البطاقة.', 'On a phone one column fills the screen and the board scrolls sideways, never the page. With a finger, a quick move scrolls, and a finger that rests takes the card.'],
    performance: ['لا يرسم المتصفح البطاقات البعيدة عن الشاشة. فوق مئات البطاقات حمّل جزءًا من كل عمود، وأعطِ `countAt` و`onMore`.', 'The browser does not paint cards far from the screen. Above some hundred cards load a part of each column, and give `countAt` and `onMore`.'],
    right: [['انقل البطاقة فورًا، وأعدها مع السبب إذا رفض الخادم.', 'Move the card at once, and put it back with the reason when the server refuses.'], ['استخدم حدًا لما يجري العمل عليه. الحد الصارم لا يقبل بطاقة أخرى، وغيره ينبّه فقط.', 'Set a limit for work in progress. A strict one takes no more cards, others only warn.']],
    wrong: [['لا تجعل السحب الطريقة الوحيدة للنقل.', 'Never make dragging the only way to move a card.'], ['لا تعرض عشرة أعمدة. ادمج المراحل القريبة.', 'Do not show ten columns. Join stages that are close.']],
    limits: [['تُنقل بطاقة واحدة في كل مرة. لا اختيار لعدة بطاقات.', 'One card is moved at a time. Several cannot be chosen.'], ['لا تُنقل الأعمدة نفسها بالسحب. ترتيبها من الصفحة.', 'The columns themselves are not dragged. The page gives their order.']],
    changes: [],
    near: 'DataGrid StatusTracker TreeView',
    omit: {
      html: ['اللوحة تفاعلية ولا تعمل بعلامات HTML وحدها.', 'The board is interactive and does not work as markup alone.'],
      methods: ['لا دوال لها. كل شيء من الخصائص، و`moveItem` دالة مساعدة تعيد القائمة بعد النقل.', 'It has no methods. Everything comes from the properties; `moveItem` is a helper that returns the list after a move.'],
      themes: ['اختر المظهر في التجربة أعلاه.', 'Choose the theme in the trial above.'],
      changes: ['لم يُنشر إصدار بعد، فلا تغييرات تُذكر.', 'No version has been released yet, so there are no changes to list.'],
      csharp: ['الخادم الذي يحفظ النقل خاص بكل سجل: يفحص الصلاحية والمرحلة ورقم الإصدار.', 'The server that saves a move belongs to each kind of record: it checks the right, the stage and the version.'],
    },
  },
};
