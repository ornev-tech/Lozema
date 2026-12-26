import type { Language } from '@lozema/core';

/** The words that components bring themselves. `#` stands for the part that changes. Everything else comes from the page. */
export interface Texts {
  more: string;
  options: string;
  actionsFor: string;
  copy: string;
  copied: string;
  copyFailed: string;
  yes: string;
  no: string;
  empty: string;
  removed: string;
  onlySpaces: string;
  secretChanged: string;
  from: string;
  to: string;
  required: string;
  wrongEmail: string;
  wrongUrl: string;
  showPassword: string;
  tooLong: string;
  lettersLeft: string;
  notNumber: string;
  tooSmall: string;
  tooLarge: string;
  tooManyDecimals: string;
  tooManyDigits: string;
  between: string;
  atLeast: string;
  atMost: string;
  increase: string;
  decrease: string;
  dropHere: string;
  chooseFile: string;
  chooseFiles: string;
  megabytes: string;
  wrongType: string;
  tooBig: string;
  uploaded: string;
  uploadFailed: string;
  uploadAgain: string;
  stopUpload: string;
  removeItem: string;
  selectAll: string;
  notSaved: string;
  clear: string;
  showList: string;
  typeMore: string;
  loading: string;
  loadFailed: string;
  noResults: string;
  firstOnly: string;
  results: string;
  andMore: string;
  notDate: string;
  datePattern: string;
  dateBetween: string;
  dateFrom: string;
  closed: string;
  dateUntil: string;
  openCalendar: string;
  calendar: string;
  previousMonth: string;
  nextMonth: string;
  today: string;
  thisMonth: string;
  periods: string;
  rangeFrom: string;
  rangeTo: string;
  rangeIncomplete: string;
  endFirst: string;
  rangeTooLong: string;
  hijri: string;
  hijriSame: string;
  date: string;
  time: string;
  showTimes: string;
  notTime: string;
  timeBetween: string;
  timeMissing: string;
  dateMissing: string;
  skipped: string;
  zone: string;
  newCount: string;
  paused: string;
  failed: string;
  close: string;
  cancel: string;
  save: string;
  delete: string;
  deleteTitle: string;
  deleteText: string;
  unsavedTitle: string;
  unsavedText: string;
  discard: string;
  keepEditing: string;
  pin: string;
  backToList: string;
  previousRecord: string;
  nextRecord: string;
  messages: string;
  noDataTitle: string;
  noDataText: string;
  noResultsTitle: string;
  noResultsText: string;
  noAccessTitle: string;
  noAccessText: string;
  forbiddenTitle: string;
  forbiddenText: string;
  notFoundTitle: string;
  notFoundText: string;
  brokenTitle: string;
  brokenText: string;
  offlineTitle: string;
  offlineText: string;
  reference: string;
  copyReference: string;
  tryAgain: string;
  goHome: string;
  errorsIn: string;
  whereAmI: string;
  hiddenLevels: string;
  showMore: string;
  stepCurrent: string;
  stepLate: string;
  accountGone: string;
  leaveTitle: string;
  leaveText: string;
  leave: string;
  stay: string;
  saving: string;
  locked: string;
  defaultValue: string;
  useDefault: string;
  languages: string;
  missingLanguages: string;
  stepOf: string;
  stepDone: string;
  stepWrong: string;
  next: string;
  back: string;
  finish: string;
  skip: string;
  filters: string;
  clearFilters: string;
  showResults: string;
  filtersCleared: string;
  search: string;
}

export const texts: Record<Language, Texts> = {
  ar: {
    more: 'المزيد',
    options: 'خيارات أخرى',
    actionsFor: 'إجراءات #',
    copy: 'نسخ',
    copied: 'تم النسخ',
    copyFailed: 'منع المتصفح النسخ. انسخ النص يدويًا.',
    yes: 'نعم',
    no: 'لا',
    empty: 'فارغ',
    removed: 'محذوف',
    onlySpaces: 'مسافات فقط',
    secretChanged: 'تغيّر، ولا تُعرض قيمته',
    from: 'من',
    to: 'إلى',
    required: 'مطلوب',
    wrongEmail: 'اكتب عنوانًا كاملًا، مثل #',
    wrongUrl: 'اكتب رابطًا كاملًا، مثل #',
    showPassword: 'إظهار كلمة المرور',
    tooLong: 'عدد الحروف الزائدة عن المسموح: #',
    lettersLeft: 'عدد الحروف المتبقية: #',
    notNumber: 'اكتب رقمًا، مثل #',
    tooSmall: 'أقل قيمة مسموحة هي #',
    tooLarge: 'أعلى قيمة مسموحة هي #',
    tooManyDecimals: 'عدد الخانات العشرية المسموحة: #',
    tooManyDigits: 'عدد الأرقام المسموحة: #',
    between: 'من # إلى #.',
    atLeast: '# على الأقل.',
    atMost: '# على الأكثر.',
    increase: 'زيادة',
    decrease: 'إنقاص',
    dropHere: 'أفلت الملفات هنا',
    chooseFile: 'اختيار ملف',
    chooseFiles: 'اختيار ملفات',
    megabytes: 'م.ب',
    wrongType: 'هذا النوع من الملفات غير مسموح',
    tooBig: 'الملف أكبر من المسموح، وهو #',
    uploaded: 'تم الرفع',
    uploadFailed: 'تعذر الرفع. حاول مرة أخرى.',
    uploadAgain: 'إعادة رفع #',
    stopUpload: 'إيقاف رفع #',
    removeItem: 'إزالة #',
    selectAll: 'تحديد الكل',
    notSaved: 'لم يُحفظ التغيير. حاول مرة أخرى.',
    clear: 'مسح',
    showList: 'إظهار القائمة',
    typeMore: 'عدد الحروف المطلوبة للبحث: #',
    loading: 'جارٍ التحميل…',
    loadFailed: 'تعذر التحميل. غيّر البحث أو حاول مرة أخرى.',
    noResults: 'لا توجد نتائج',
    firstOnly: 'هذه أول # نتيجة. اكتب كلمة أخرى للتضييق.',
    results: 'عدد النتائج: #',
    andMore: 'و# غيرها',
    notDate: 'اكتب التاريخ مثل #',
    datePattern: 'يوم/شهر/سنة',
    dateBetween: 'اختر تاريخًا من # إلى #',
    dateFrom: 'اختر تاريخًا من # أو بعده',
    closed: 'هذا اليوم غير متاح',
    dateUntil: 'اختر تاريخًا حتى #',
    openCalendar: 'فتح التقويم',
    calendar: 'التقويم',
    previousMonth: 'الشهر السابق',
    nextMonth: 'الشهر التالي',
    today: 'اليوم',
    thisMonth: 'هذا الشهر',
    periods: 'فترات جاهزة',
    rangeFrom: 'من تاريخ',
    rangeTo: 'إلى تاريخ',
    rangeIncomplete: 'اختر بداية الفترة ونهايتها',
    endFirst: 'نهاية الفترة قبل بدايتها',
    rangeTooLong: 'عدد الأيام المسموحة: #',
    hijri: 'الموافق #.',
    hijriSame: 'الموافق #',
    date: 'التاريخ',
    time: 'الوقت',
    showTimes: 'إظهار الأوقات',
    notTime: 'اكتب الوقت مثل #',
    timeBetween: 'اختر وقتًا من # إلى #',
    timeMissing: 'اختر الوقت أيضًا',
    dateMissing: 'اختر التاريخ أيضًا',
    skipped: 'هذا الوقت غير موجود في هذا اليوم لأن الساعة تُقدَّم فيه',
    zone: 'المنطقة الزمنية: #.',
    newCount: 'الجديد: #',
    paused: 'متوقف مؤقتًا',
    failed: 'تعذر الإكمال',
    close: 'إغلاق',
    cancel: 'إلغاء',
    save: 'حفظ',
    delete: 'حذف',
    deleteTitle: 'حذف #؟',
    deleteText: 'لا يمكن التراجع عن الحذف.',
    unsavedTitle: 'تغييرات غير محفوظة',
    unsavedText: 'هل تريد تجاهل ما أدخلته؟',
    discard: 'تجاهل التغييرات',
    keepEditing: 'متابعة التحرير',
    pin: 'تثبيت',
    backToList: 'رجوع إلى القائمة',
    previousRecord: 'السجل السابق',
    nextRecord: 'السجل التالي',
    messages: 'الرسائل',
    noDataTitle: 'لا توجد بيانات بعد',
    noDataText: 'ستظهر السجلات هنا بعد إضافتها.',
    noResultsTitle: 'لا توجد نتائج',
    noResultsText: 'غيّر البحث أو امسح عوامل التصفية.',
    noAccessTitle: 'لا تملك صلاحية العرض',
    noAccessText: 'اطلب الصلاحية من مدير النظام.',
    forbiddenTitle: 'لا تملك صلاحية فتح هذه الصفحة',
    forbiddenText: 'اطلب الصلاحية من مدير النظام.',
    notFoundTitle: 'الصفحة غير موجودة',
    notFoundText: 'ربما نُقلت الصفحة أو حُذفت. تحقق من الرابط.',
    brokenTitle: 'حدث خطأ في الخادم',
    brokenText: 'لم يكتمل طلبك. حاول مرة أخرى بعد قليل.',
    offlineTitle: 'لا يوجد اتصال بالإنترنت',
    offlineText: 'تحقق من الاتصال ثم حاول مرة أخرى.',
    reference: 'الرقم المرجعي:',
    copyReference: 'نسخ الرقم المرجعي',
    tryAgain: 'إعادة المحاولة',
    goHome: 'الصفحة الرئيسية',
    errorsIn: 'أخطاء: #',
    whereAmI: 'مسار الصفحة',
    hiddenLevels: 'صفحات أعلى',
    showMore: 'عرض المزيد',
    stepCurrent: 'الخطوة الحالية',
    stepLate: 'متأخرة',
    accountGone: 'حساب محذوف',
    leaveTitle: 'مغادرة الصفحة بلا حفظ؟',
    leaveText: 'ستفقد ما غيّرته في هذه الصفحة.',
    leave: 'مغادرة بلا حفظ',
    stay: 'البقاء هنا',
    saving: 'جارٍ الحفظ',
    locked: 'مقفل',
    defaultValue: 'القيمة الافتراضية: #',
    useDefault: 'استخدام الافتراضية',
    languages: 'اللغات',
    missingLanguages: 'بلا ترجمة: #',
    stepOf: 'الخطوة # من #',
    stepDone: 'مكتملة',
    stepWrong: 'فيها خطأ',
    next: 'التالي',
    back: 'السابق',
    finish: 'إنهاء',
    skip: 'تخطٍ',
    filters: 'التصفية',
    clearFilters: 'مسح التصفية',
    showResults: 'عرض النتائج',
    filtersCleared: 'مُسحت التصفية',
    search: 'بحث',
  },
  en: {
    more: 'More',
    options: 'More options',
    actionsFor: 'Actions for #',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'The browser blocked copying. Copy the text by hand.',
    yes: 'Yes',
    no: 'No',
    empty: 'Empty',
    removed: 'Removed',
    onlySpaces: 'Only spaces',
    secretChanged: 'Changed, its value is not shown',
    from: 'From',
    to: 'to',
    required: 'required',
    wrongEmail: 'Enter a full address, like #',
    wrongUrl: 'Enter a full address, like #',
    showPassword: 'Show password',
    tooLong: 'Letters over the limit: #',
    lettersLeft: 'Letters left: #',
    notNumber: 'Enter a number, like #',
    tooSmall: 'The lowest value is #',
    tooLarge: 'The highest value is #',
    tooManyDecimals: 'Decimals allowed: #',
    tooManyDigits: 'Digits allowed: #',
    between: 'From # to #.',
    atLeast: 'At least #.',
    atMost: 'At most #.',
    increase: 'Increase',
    decrease: 'Decrease',
    dropHere: 'Drop files here',
    chooseFile: 'Choose a file',
    chooseFiles: 'Choose files',
    megabytes: 'MB',
    wrongType: 'This type of file is not allowed',
    tooBig: 'The file is larger than #',
    uploaded: 'uploaded',
    uploadFailed: 'The upload failed. Try again.',
    uploadAgain: 'Upload # again',
    stopUpload: 'Stop uploading #',
    removeItem: 'Remove #',
    selectAll: 'Select all',
    notSaved: 'The change was not saved. Try again.',
    clear: 'Clear',
    showList: 'Show the list',
    typeMore: 'Letters needed to search: #',
    loading: 'Loading…',
    loadFailed: 'Loading failed. Change the search or try again.',
    noResults: 'No results',
    firstOnly: 'These are the first # results. Type another word to narrow them.',
    results: 'Results: #',
    andMore: 'and # more',
    notDate: 'Enter the date like #',
    datePattern: 'dd/mm/yyyy',
    dateBetween: 'Choose a date from # to #',
    dateFrom: 'Choose # or later',
    closed: 'This day is not available',
    dateUntil: 'Choose # or earlier',
    openCalendar: 'Open the calendar',
    calendar: 'Calendar',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    today: 'Today',
    thisMonth: 'This month',
    periods: 'Ready periods',
    rangeFrom: 'From',
    rangeTo: 'To',
    rangeIncomplete: 'Choose the start and the end of the period',
    endFirst: 'The period ends before it starts',
    rangeTooLong: 'Days allowed: #',
    hijri: '#.',
    hijriSame: '#',
    date: 'Date',
    time: 'Time',
    showTimes: 'Show times',
    notTime: 'Enter the time like #',
    timeBetween: 'Choose a time from # to #',
    timeMissing: 'Choose the time too',
    dateMissing: 'Choose the date too',
    skipped: 'This time does not exist on this day, because the clocks move forward',
    zone: 'Time zone: #.',
    newCount: 'new: #',
    paused: 'Paused',
    failed: 'Failed',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    deleteTitle: 'Delete #?',
    deleteText: 'This cannot be undone.',
    unsavedTitle: 'Unsaved changes',
    unsavedText: 'Discard what you entered?',
    discard: 'Discard changes',
    keepEditing: 'Keep editing',
    pin: 'Pin',
    backToList: 'Back to the list',
    previousRecord: 'Previous record',
    nextRecord: 'Next record',
    messages: 'Messages',
    noDataTitle: 'Nothing here yet',
    noDataText: 'Records appear here after they are added.',
    noResultsTitle: 'No results',
    noResultsText: 'Change the search or clear the filters.',
    noAccessTitle: 'You do not have access',
    noAccessText: 'Ask an administrator for access.',
    forbiddenTitle: 'You may not open this page',
    forbiddenText: 'Ask an administrator for access.',
    notFoundTitle: 'Page not found',
    notFoundText: 'The page may have moved or been deleted. Check the address.',
    brokenTitle: 'Something went wrong on the server',
    brokenText: 'Your request was not completed. Try again in a moment.',
    offlineTitle: 'You are offline',
    offlineText: 'Check the connection and try again.',
    reference: 'Reference:',
    copyReference: 'Copy the reference',
    tryAgain: 'Try again',
    goHome: 'Home page',
    errorsIn: 'Errors: #',
    whereAmI: 'Path of the page',
    hiddenLevels: 'Pages above',
    showMore: 'Show more',
    stepCurrent: 'current step',
    stepLate: 'late',
    accountGone: 'Deleted account',
    leaveTitle: 'Leave without saving?',
    leaveText: 'What you changed on this page will be lost.',
    leave: 'Leave without saving',
    stay: 'Stay here',
    saving: 'Saving',
    locked: 'Locked',
    defaultValue: 'Default: #',
    useDefault: 'Use the default',
    languages: 'Languages',
    missingLanguages: 'Not translated: #',
    stepOf: 'Step # of #',
    stepDone: 'done',
    stepWrong: 'has an error',
    next: 'Next',
    back: 'Back',
    finish: 'Finish',
    skip: 'Skip',
    filters: 'Filters',
    clearFilters: 'Clear filters',
    showResults: 'Show results',
    filtersCleared: 'Filters cleared',
    search: 'Search',
  },
};
