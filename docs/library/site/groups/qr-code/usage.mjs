export const usage = {
  QrCode: {
    when: ['لينتقل شخص من الورق أو من شاشة إلى هاتفه: صفحة طلب، أو تتبع شحنة، أو ربط تطبيق رموز التحقق.', 'To take people from paper or a screen to their phone: an order, a delivery to follow, or an authenticator app.'],
    not: ['ليس على الهاتف نفسه، فهناك يكفي رابط. ولنسخ نص استخدم `CopyButton`.', 'Not on the phone itself, where a link is enough. To copy a text use `CopyButton`.'],
    keys: [['Tab', 'يصل إلى الأزرار إن وُجدت.', 'Reaches the buttons, if there are any.']],
    reader: ['صورة تُقرأ بوصفها label. ضع الرابط نفسه بجانبها لمن لا يستطيع مسحها.', 'An image, read as its label. Put the link itself beside it for those who cannot scan.'],
    arabic: ['الرمز لا ينعكس في العربية، فلا كاميرا تقرؤه معكوسًا. ويحمل النص العربي كما هو.', 'The code does not turn around in Arabic, because no camera would read it. It holds Arabic text as it is.'],
    anatomy: [['label', 'الرمز نفسه، وحوله حافة خالية يحتاج إليها القارئ.', 'The code, with the empty edge that a reader needs.'], ['tools', 'تنزيل وطباعة.', 'Download and print.']],
    responsive: ['لا يزيد عن عرض مكانه ويبقى حادًا في كل حجم لأنه SVG.', 'Never wider than its place, and sharp in any size because it is SVG.'],
    performance: ['يُحسب في المتصفح في أجزاء من الثانية، ولا يُرسل النص إلى أي خدمة.', 'Worked out in the browser within milliseconds. The text is sent to no service.'],
    right: [['اختبر الرمز المطبوع بهاتف قبل طباعة الكمية كلها.', 'Test a printed code with a phone before printing them all.'], ['استخدم `high` لما يُلصق على صناديق أو يتعرض للخدش.', 'Use `high` for what is stuck on boxes or gets scratched.']],
    wrong: [['لا تضع في الرمز كلمة مرور أو رابط دخول لا ينتهي.', 'Never put a password or a sign-in link that does not expire into a code.'], ['لا تعطه لونين متقاربين.', 'Do not give it two colors that are close to each other.']],
    limits: [['حتى 2953 حرفًا لاتينيًا مع `low`، ونحو نصفها بالعربية. الأطول يعرض رسالة بدل الرمز.', 'Up to 2953 Latin letters with `low`, about half as many Arabic ones. A longer text shows a message in place of the code.'], ['لا مكان لشعار في وسطه.', 'There is no place for a logo in its middle.']],
    near: 'CopyButton Print FileUpload',
  },
};
