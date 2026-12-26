export const usage = {
  MessageCenter: {
    when: ['لصفحة تأتي رسائلها من أكثر من مكان: حقول في تبويبات، وتحقق في الخادم، وسجلات أخرى.', 'For a page whose messages come from several places: fields in tabs, checks on the server, other records.'],
    not: ['لنموذج قصير يكفي `ErrorSummary`. ولخبر عابر مثل «تم الحفظ» استخدم `Toasts`.', 'A short form only needs `ErrorSummary`. For passing news such as "Saved" use `Toasts`.'],
    keys: [['Enter Space', 'يفتح القائمة، وعلى رسالة ينتقل إلى حقلها أو سجلها.', 'Opens the list, and on a message goes to its field or record.'], ['Arrow keys', 'بين أنواع الرسائل.', 'Between the kinds of messages.'], ['Escape', 'يغلق القائمة ويعيد التركيز إلى الزر.', 'Closes the list and gives the focus back to the button.']],
    reader: ['اسم الزر هو العدد والنوع الأخطر في كلمات. ويُقرأ العدد الجديد كلما تغيّر، لا عند فتح الصفحة. ويسبق كل رسالة نوعها.', 'The name of the button is the number and the worst kind in words. A new number is read out when it changes, not when the page opens. Each message starts with its kind.'],
    arabic: ['العدد بصيغته الصحيحة: خطأ واحد، خطآن، 3 أخطاء، 11 خطأً.', 'Numbers take their right form in Arabic, which has six of them.'],
    anatomy: [['button', 'أيقونة النوع الأخطر وعدد رسائله، ثم عدد البقية.', 'The icon of the worst kind and its number, then the number of the others.'], ['kinds', 'فلتر بالنوع، يظهر عندما يوجد أكثر من نوع.', 'A filter by kind, there only when there is more than one.'], ['message', 'النص ومكانه، وتفاصيل تنفتح تحته، وزر إزالة لما لا حقل له.', 'The text and its place, details that open below it, and a button to remove one without a field.']],
    responsive: ['تأخذ القائمة عرض الهاتف، وتُمرَّر وحدها إن طالت.', 'The list takes the width of a phone and scrolls by itself when it is long.'],
    performance: ['لا تُبنى القائمة قبل الفتح.', 'The list is made when it opens.'],
    right: [['اجمع الرسائل بـ`useMessages`: كل مصدر يستبدل رسائله وحدها.', 'Collect the messages with `useMessages`: each source replaces only its own.'], ['أعطِ `Field` رسالته بـ`fieldMessage`، فيظهر النص نفسه في المكانين.', 'Give a `Field` its message with `fieldMessage`, so the same words stand in both places.'], ['اكتب في `place` اسم التبويب أو السطر.', 'Name the tab or the line in `place`.']],
    wrong: [['لا تخفِ الخطأ عن حقله لأنه في القائمة.', 'Do not hide an error at its field because it is in the list.'], ['لا تعرض نص استثناء من الخادم.', 'Do not show the text of an exception of the server.']],
    limits: [['لا يحفظ الرسائل بعد مغادرة الصفحة. لما يجب أن يبقى استخدم الإشعارات.', 'It keeps no messages after the page is left. Use notices for what has to stay.']],
    near: 'ErrorSummary Field Callout Toasts PopoverButton',
  },
};
