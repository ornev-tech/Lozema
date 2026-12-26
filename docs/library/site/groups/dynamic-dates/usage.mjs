export const usage = {
  DynamicDateRange: {
    when: ['لتصفية قائمة أو تقرير بفترة تتحرك مع الأيام، وخاصة حين تُحفظ في عرض محفوظ أو تقرير دوري.', 'To filter a list or a report by a period that moves with the days, above all when it is kept in a saved view or a repeated report.'],
    not: ['لتاريخين ثابتين دائمًا استخدم `DateRangePicker`، وليوم واحد `DatePicker`.', 'For two dates that never move use `DateRangePicker`, for one day `DatePicker`.'],
    keys: [['ArrowUp ArrowDown', 'يختار من القائمة، ويزيد العدد أو ينقصه.', 'Chooses from the list, and raises or lowers the number.'], ['Tab', 'إلى العدد ثم الوحدة، أو إلى التاريخ.', 'To the number and then the unit, or to the date.']],
    reader: ['مجموعة باسم الحقل. التواريخ الناتجة جزء من وصفها، ولكل عدد وتاريخ اسمه وخطؤه.', 'A group with the name of the field. The dates that come out are part of its description, and each number and date has its name and error.'],
    arabic: ['لكل عدد صيغته: يومان، 7 أيام، 30 يومًا. أول الأسبوع من إعدادات `LozemaProvider`.', 'Each number has its Arabic form. The first day of the week comes from the settings of `LozemaProvider`.'],
    anatomy: [['period', 'القائمة، وفيها القواعد في مجموعات.', 'The list with the rules in groups.'], ['parts', 'العدد والوحدة، أو التاريخ، حين تحتاج القاعدة إليها.', 'The number and unit, or the date, where the rule needs them.'], ['dates', 'التواريخ التي تعطيها القاعدة اليوم.', 'The dates that the rule gives today.']],
    responsive: ['يقف العدد والوحدة تحت بعضهما على الشاشة الضيقة. القائمة هي قائمة الهاتف نفسه.', 'Number and unit stand one below the other on a narrow screen. The list is that of the phone itself.'],
    performance: ['ملف مستقل بلا ملف أنماط. الحساب في الصفحة، بلا طلب من الخادم.', 'A file of its own without a style sheet. It calculates on the page, without asking the server.'],
    right: [['احفظ القاعدة، لا التواريخ. خذ التواريخ من `useDateRule` عند كل بحث.', 'Save the rule and not the dates. Take the dates from `useDateRule` for each search.'], ['اقرأ ما حُفظ بـ`readDateRule`، فالقاعدة القديمة أو المكسورة تعود `null`.', 'Read what was saved with `readDateRule`: an old or broken rule comes back as `null`.'], ['في الخادم استخدم `DateRule` من حزمة C#، فيعطي التواريخ نفسها.', 'On the server use `DateRule` of the C# package, which gives the same dates.']],
    wrong: [['لا تبحث حين تكون `isComplete` بقيمة `false`: ستظهر كل السجلات.', 'Do not search while `isComplete` is `false`: all records would appear.']],
    limits: [['الأيام تشمل اليوم، والوحدات الأطول كاملة ولا تشمل الحالية: آخر 3 أشهر هي الأشهر الثلاثة السابقة لهذا الشهر.', 'Days include today. Longer units are whole and leave out the current one: the last 3 months are the three before this month.'], ['أيام فقط، بلا ساعات. وأكبر عدد 999.', 'Days only, without hours. The largest number is 999.'], ['السنة ميلادية تبدأ في يناير. للسنة المالية أضف قاعدة في `own`.', 'The year is Gregorian and begins in January. For a fiscal year add a rule to `own`.']],
    near: 'DateRangePicker FilterBar SavedViews',
  },
};
