/* The five parts that the inventory first put off. */
export const groups = [{
  id: 'extras', order: 175, icon: 'star', from: '@lozema/react/extras', ar: 'مكونات إضافية', en: 'More components', tests: ['extras'], parts: [
    { name: 'Rating', ar: 'التقييم', en: 'Rating', use: { ar: 'درجة من نجمة إلى خمس، للإدخال أو لعرض متوسط.', en: 'A score from one to five stars, to enter it or to show an average.' }, ids: 'LZ-INP-17', covers: ['LZ-INP-17'], words: 'stars score review feedback نجوم مراجعة درجة' },
    { name: 'SignaturePad', ar: 'مساحة التوقيع', en: 'Signature pad', use: { ar: 'توقيع يُرسم بالإصبع أو القلم أو الفأرة، أو اسم يُكتب.', en: 'A signature drawn with a finger, a pen or the mouse, or a typed name.' }, ids: 'LZ-INP-18', covers: ['LZ-INP-18'], words: 'sign draw canvas ink امضاء إمضاء رسم' },
    { name: 'ImageCarousel', ar: 'عارض الصور المتتابع', en: 'Image carousel', use: { ar: 'صور متتابعة يقلّبها القارئ بنفسه. لا تتحرك وحدها أبدًا.', en: 'Images one after another that the reader turns. They never move by themselves.' }, ids: 'LZ-LST-12', covers: ['LZ-LST-12'], words: 'slider slideshow gallery slides شرائح معرض سلايدر', uses: ['IconButton', 'ImageViewer'] },
    { name: 'MapView', ar: 'الخريطة', en: 'Map', use: { ar: 'مناطق ملوّنة بحسب قيمتها، وأماكن، فوق أي خلفية أو بلا خلفية.', en: 'Regions colored by their value, and places, on any background or none.' }, ids: 'LZ-CHT-10', covers: ['LZ-CHT-10'], words: 'geo choropleth marker pin location regions tiles openstreetmap خرائط موقع مناطق' },
    { name: 'Footer', ar: 'تذييل الصفحة', en: 'Footer', use: { ar: 'سطر واحد: المالك، والصفحات القانونية، والإصدار.', en: 'One line: the owner, the legal pages and the version.' }, ids: 'LZ-NAV-14', covers: ['LZ-NAV-14'], words: 'bottom legal copyright version حقوق إصدار أسفل' },
  ],
}];
