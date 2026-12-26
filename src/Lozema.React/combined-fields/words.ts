import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a number or a value. */
const words = {
  ar: {
    from: 'من', to: 'إلى', order: 'وقت النهاية يجب أن يكون بعد وقت البداية.', fromMissing: 'اختر وقت البداية.', toMissing: 'اختر وقت النهاية.', tooShort: 'المدة أقصر من المسموح. أقل مدة: #.', tooLong: 'المدة أطول من المسموح. أكبر مدة: #.', length: 'المدة: #.', nextDay: 'المدة: #، وتنتهي في اليوم التالي.', and: '# و#',
    unit: 'الوحدة',
    useCamera: 'قراءة بالكاميرا', cameraTitle: 'قراءة الباركود بالكاميرا', aim: 'وجّه الكاميرا إلى الباركود.', asking: 'في انتظار إذن الكاميرا', video: 'صورة الكاميرا', denied: 'لا إذن لاستخدام الكاميرا', deniedHelp: 'اسمح بها من إعدادات المتصفح لهذا الموقع، أو اكتب الأرقام الموجودة تحت الباركود.', noCamera: 'لا توجد كاميرا متاحة', noCameraHelp: 'اكتب الأرقام الموجودة تحت الباركود.', read: 'قُرئ الباركود #',
    notDigits: 'اكتب أرقامًا فقط.', wrongLength: 'عدد الأرقام غير صحيح. المطلوب: #.', wrongCheck: 'رقم التحقق الأخير لا يطابق ما قبله. راجع الأرقام.', or: ' أو ',
    country: 'الدولة', building: 'رقم المبنى', street: 'الشارع', district: 'الحي', city: 'المدينة', region: 'المنطقة', governorate: 'المحافظة', emirate: 'الإمارة', postalCode: 'الرمز البريدي', secondary: 'الرقم الفرعي', unitNumber: 'رقم الوحدة', shortAddress: 'العنوان المختصر', floor: 'الدور', apartment: 'الشقة', landmark: 'علامة مميزة', box: 'صندوق البريد', line: 'العنوان',
    missing: 'هذه الخانة مطلوبة.', digits: 'المطلوب #.', shortForm: 'المطلوب أربعة حروف إنجليزية ثم أربعة أرقام، مثل RRRD2929.', choose: 'اختر', noAddress: 'لا يوجد عنوان',
  },
  en: {
    from: 'From', to: 'To', order: 'The end must be later than the start.', fromMissing: 'Choose the start.', toMissing: 'Choose the end.', tooShort: 'This is shorter than allowed. The least is #.', tooLong: 'This is longer than allowed. The most is #.', length: 'Length: #.', nextDay: 'Length: #, ending on the next day.', and: '# and #',
    unit: 'Unit',
    useCamera: 'Read with the camera', cameraTitle: 'Read a barcode with the camera', aim: 'Point the camera at the barcode.', asking: 'Waiting for permission to use the camera', video: 'Picture of the camera', denied: 'No permission to use the camera', deniedHelp: 'Allow it in the settings of the browser for this site, or type the digits below the barcode.', noCamera: 'No camera is available', noCameraHelp: 'Type the digits below the barcode.', read: 'Read the barcode #',
    notDigits: 'Write digits only.', wrongLength: 'The number of digits is not right. Needed: #.', wrongCheck: 'The last digit does not match the others. Check the digits.', or: ' or ',
    country: 'Country', building: 'Building number', street: 'Street', district: 'District', city: 'City', region: 'Region', governorate: 'Governorate', emirate: 'Emirate', postalCode: 'Postal code', secondary: 'Secondary number', unitNumber: 'Unit number', shortAddress: 'Short address', floor: 'Floor', apartment: 'Apartment', landmark: 'Landmark', box: 'PO box', line: 'Address',
    missing: 'This is required.', digits: 'Needed: #.', shortForm: 'Needed: four Latin letters and then four digits, such as RRRD2929.', choose: 'Choose', noAddress: 'No address',
  },
} satisfies Record<Language, Record<string, string>>;

export type Words = (typeof words)['ar'];
export const useWords = (): Words => words[useReader().language];
export const wordsOf = (language: Language): Words => words[language];

export const digitCount: CountForms = {
  ar: { zero: '# رقم', one: 'رقم واحد', two: 'رقمان', few: '# أرقام', many: '# رقمًا', other: '# رقم' },
  en: { one: '# digit', other: '# digits' },
};
export const hourCount: CountForms = {
  ar: { zero: '# ساعة', one: 'ساعة', two: 'ساعتان', few: '# ساعات', many: '# ساعة', other: '# ساعة' },
  en: { one: '# hour', other: '# hours' },
};
export const minuteCount: CountForms = {
  ar: { zero: '# دقيقة', one: 'دقيقة', two: 'دقيقتان', few: '# دقائق', many: '# دقيقة', other: '# دقيقة' },
  en: { one: '# minute', other: '# minutes' },
};
