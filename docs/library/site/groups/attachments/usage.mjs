export const usage = {
  AttachmentManager: {
    when: ['لملفات سجل محفوظ: عقود وفواتير وصور، يضيفها أكثر من شخص على مدى أيام.', 'For the files of a saved record: contracts, invoices and photos that several people add over days.'],
    not: ['لملف واحد في نموذج يُحفظ معه استخدم `FileUpload`، ولصور منتج مرتبة `ImageManager`، ولعرض الملفات فقط `FileList`.', 'For a file that is saved with a form use `FileUpload`, for the ordered images of a product `ImageManager`, only to list files `FileList`.'],
    keys: [['Tab', 'يصل إلى زر الاختيار ثم إلى أزرار كل ملف.', 'Reaches the button that chooses, then the buttons of each file.'], ['Enter Space', 'يعرض الملف أو ينزّله أو يسأل قبل حذفه.', 'Shows the file, downloads it, or asks before it is deleted.'], ['Escape', 'يغلق العرض أو السؤال.', 'Closes the view or the question.']],
    reader: ['قائمة باسم السجل. يُقرأ تقدم كل رفع، ونتيجته، وسبب الرفض بجانب ملفه. كل زر يذكر اسم الملف.', 'A list named after the record. The progress and result of each upload are read, and a refusal with its file. Each button names its file.'],
    arabic: ['اسم الملف يتبع اتجاه أول حروفه، أيًا كانت لغة الصفحة.', 'The name of a file follows its first letters, whatever the language of the page.'],
    anatomy: [['add', 'مكان الإفلات والاختيار، وفيه الحدود.', 'The place to drop and choose, with the limits.'], ['list', 'الملفات المحفوظة، ثم التي في الطريق.', 'The kept files, then those on their way.'], ['address', 'العرض: صورة مع تكبير، أو ملف PDF.', 'The view: an image with zoom, or a PDF file.']],
    responsive: ['صف لكل ملف على كل الشاشات. الاسم الطويل يُقص، والأزرار تبقى ظاهرة.', 'One row for each file on all screens. A long name is cut and the buttons stay in view.'],
    performance: ['ثلاثة ملفات في الوقت نفسه والباقي ينتظر. لا يُطلب عنوان الملف إلا عند فتحه، فيمكن أن ينتهي بعد دقائق.', 'Three files at a time, the others wait. The address of a file is asked for only when it is opened, so it may expire after minutes.'],
    methods: [['serverStorage', '(options: ServerStorageOptions) => AttachmentStorage', 'تخزين جاهز على أربعة عناوين: GET للقائمة، وPOST لملف، وDELETE وGET لملف واحد. لغيره اكتب الدوال الأربع بنفسك.', 'A ready storage for four addresses: GET for the list, POST for a file, DELETE and GET for one of them. For another one write the four functions.']],
    right: [['أعد من الخادم رسالة يفهمها الناس، فهي تظهر بجانب الملف.', 'Let the server answer with a message for people: it is shown beside the file.'], ['ليرسل الخادم الملفات مع `Content-Disposition` و`X-Content-Type-Options: nosniff`.', 'Let the server send files with `Content-Disposition` and `X-Content-Type-Options: nosniff`.']],
    wrong: [['لا تعتمد على `accept` و`rights` للحماية. الخادم وحده يمنع.', 'Do not rely on `accept` and `rights` for safety. Only the server can refuse.']],
    limits: [['لا يستكمل رفعًا انقطع، بل يبدأ الملف من أوله.', 'An upload that broke off starts from the beginning.'], ['لا يعرض ملفات Office، بل ينزّلها.', 'Office files are not shown, only downloaded.'], ['عرض PDF من المتصفح نفسه. من لا يعرضه داخل الصفحة يعطي رابطًا يفتحه.', 'The browser shows a PDF by itself. One that does not do so inside a page offers a link that opens it.']],
    near: 'FileUpload FileList ImageManager',
  },
};
