/* Fields of several parts that belong together. */
const uses = (...names) => ({ uses: names });
export const groups = [{
  id: 'combined-fields', order: 105, icon: 'edit', area: 'forms', from: '@lozema/react/combined-fields', ar: 'حقول مركّبة', en: 'Combined fields', tests: ['combined-fields'], parts: [
    { name: 'TimeRangePicker', ar: 'اختيار مدى زمني', en: 'Time range picker', use: { ar: 'من وقت إلى وقت، ومعه المدة وفحص الترتيب.', en: 'From one time to another, with the length and a check of the order.' }, adds: ['LZ-ADD-06'], words: 'hours working quiet shift from to ساعات العمل دوام وردية من إلى', ...uses('TimePicker', 'Field') },
    { name: 'QuantityInput', ar: 'رقم بوحدة تتغير', en: 'Unit selector', use: { ar: 'كمية ووحدتها. تغيير الوحدة يحوّل الرقم.', en: 'An amount and its unit. Another unit converts the number.' }, adds: ['LZ-ADD-10'], words: 'unit weight length convert kg gram وحدة وزن طول تحويل كيلو جرام', ...uses('NumberInput', 'Select') },
    { name: 'BarcodeInput', ar: 'إدخال باركود', en: 'Barcode input', use: { ar: 'رقم يُكتب أو يقرؤه جهاز أو كاميرا، ويُفحص رقمه الأخير.', en: 'A number that is typed or read by a scanner or a camera. Its last digit is checked.' }, adds: ['LZ-ADD-08'], words: 'barcode scan ean upc gtin camera باركود مسح كاميرا', ...uses('TextInput', 'Dialog'), permissions: ['الكاميرا تحتاج إلى إذن الشخص في متصفحه، وإلى صفحة https. لا تُحفظ الصور ولا تُرسل.', 'The camera needs permission from the person in the browser and a page on https. No picture is kept or sent.'] },
    { name: 'AddressEditor', ar: 'محرر العنوان', en: 'Address editor', use: { ar: 'أجزاء العنوان كما يكتبها كل بلد.', en: 'The parts of an address as each country writes them.' }, adds: ['LZ-ADD-09'], words: 'address street city postal shipping عنوان شارع مدينة رمز بريدي شحن', ...uses('Field', 'TextInput', 'Select', 'Combobox') },
  ],
}];
