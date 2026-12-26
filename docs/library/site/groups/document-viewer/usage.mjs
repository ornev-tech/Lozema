export const usage = {
  DocumentViewer: {
    when: ['لقراءة عقد أو فاتورة أو قائمة أسعار بجانب سجلها، دون تنزيلها.', 'To read a contract, an invoice or a price list beside its record, without saving it.'],
    not: ['لصور كثيرة من سجل واحد استخدم `ImageViewer`، ولإدارة الملفات `FileManager`.', 'For many pictures of one record use `ImageViewer`, to manage files `FileManager`.'],
    keys: [['Tab', 'يصل إلى الورقة والتكبير والتنزيل ثم إلى الملف.', 'Reaches the sheet, the zoom and the download, then the file.'], ['Arrows', 'تحرّك ما هو أكبر من مكانه.', 'Move what is larger than its place.']],
    reader: ['العناوين والقوائم والجداول تُقرأ كما هي في الملف. لكل شريحة رقمها وعنوانها، ولكل خلية عمودها وصفها.', 'Headings, lists and tables are read as they are in the file. Each slide has its number and title, each cell its column and row.'],
    arabic: ['اتجاه كل فقرة وجدول من الملف نفسه. النصوص المحفوظة بحروف Windows العربية تُقرأ أيضًا.', 'The direction of each paragraph and table comes from the file. Text that was saved in the Arabic letters of Windows is read too.'],
    anatomy: [['bar', 'الاسم والورقة والتكبير والتنزيل.', 'The name, the sheet, the zoom and the download.'], ['place', 'الملف، ويتحرك داخله ما زاد.', 'The file. What is larger moves inside it.'], ['note', 'ما لا يظهر هنا من الملف.', 'What of the file is not shown here.']],
    responsive: ['الصفحة تأخذ العرض المتاح، والجداول الواسعة تتحرك في مكانها.', 'The page takes the width there is, and wide tables move in their place.'],
    performance: ['ملفات Office تُقرأ في المتصفح حتى 20 م.ب. من النص أول 512 ك.ب، ومن الورقة أول 500 صف و60 عمودًا.', 'Office files are read in the browser, up to 20 MB. Of a text the first 512 KB are shown, of a sheet the first 500 rows and 60 columns.'],
    right: [['لشكل الصفحات تمامًا أعطِ `pdf` من خادم يحوّل ملفات Office.', 'For the exact pages give `pdf` from a server that turns Office files into PDF.'], ['أرسل الملفات مع `X-Content-Type-Options: nosniff` ونوعها الصحيح، كما يفعل `MapLozemaFiles`.', 'Send files with `X-Content-Type-Options: nosniff` and their real type, as `MapLozemaFiles` does.']],
    wrong: [['لا تعطه عنوانًا كتبه شخص لا تعرفه، فملف PDF يُفتح كصفحة من موقعك.', 'Do not give it an address that a stranger wrote: a PDF is opened as a page of your site.'], ['لا تعتمد على `download={null}` للحماية. من يرى الملف يستطيع حفظه.', 'Do not rely on `download={null}` for safety. Whoever sees a file can keep it.']],
    limits: [['من ملفات Office يظهر المحتوى: النص والعناوين والقوائم والجداول والصور. الخطوط والألوان والرسوم البيانية وأماكن الأشياء لا تظهر.', 'Of Office files the content is shown: text, headings, lists, tables and pictures. Fonts, colors, charts and places are not.'], ['الصيغ القديمة `.doc` و`.xls` و`.ppt` تُنزَّل فقط.', 'The old formats `.doc`, `.xls` and `.ppt` are only downloaded.'], ['عرض PDF من المتصفح نفسه. من لا يعرضه داخل الصفحة يعطي رابطًا يفتحه.', 'The browser shows a PDF by itself. One that does not do so inside a page offers a link that opens it.']],
    near: 'ImageViewer FileManager AttachmentManager',
  },
};
