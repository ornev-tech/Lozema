import type { Language } from '../base/direction';

/** How a person reads numbers and dates. Arabic shows Latin digits unless Arabic ones are chosen; English always shows Latin ones. */
export type Reader = { language: Language; digits?: 'latn' | 'arab' };

const locale = ({ language, digits = 'latn' }: Reader, calendar = 'gregory') => (language === 'ar' ? `ar-u-ca-${calendar}-nu-${digits}` : `en-GB-u-ca-${calendar}-nu-latn`);

/* Making a formatter is slow and a table needs thousands of values, so each kind is made once. */
const made = new Map<string, unknown>();
const once = <T>(kind: string, tag: string, options: object, make: () => T): T => {
  const key = `${kind}|${tag}|${JSON.stringify(options)}`;
  let formatter = made.get(key) as T | undefined;
  if (!formatter) made.set(key, (formatter = make()));
  return formatter;
};
const numbers = (reader: Reader, options: Intl.NumberFormatOptions = {}) => once('number', locale(reader), options, () => new Intl.NumberFormat(locale(reader), options));
const dates = (reader: Reader, options: Intl.DateTimeFormatOptions, calendar?: string) => once('date', locale(reader, calendar), options, () => new Intl.DateTimeFormat(locale(reader, calendar), options));
const withoutMarks = (text: string) => text.replace(/[\u061C\u200E\u200F]/g, '');

export const formatNumber = (value: number, reader: Reader, options?: Intl.NumberFormatOptions): string => numbers(reader, options).format(value);

export const formatPercent = (share: number, reader: Reader): string => formatNumber(share, reader, { style: 'percent', maximumFractionDigits: 1 });

/**
 * The currency by its ISO code. It decides the decimals: 2 for SAR, 3 for KWD, 0 for JPY. Arabic shows its short name, English its code.
 * Arabic text carries hidden direction marks: it is for showing, not for storing.
 */
export const formatMoney = (value: number, currency: string, reader: Reader): string => {
  const money = numbers(reader, { style: 'currency', currency });
  const { maximumFractionDigits: decimals = 2 } = money.resolvedOptions();
  const name = reader.language === 'en' ? currency : withoutMarks(money.formatToParts(0).find(p => p.type === 'currency')?.value ?? currency).replace(/\.$/, '');
  const amount = formatNumber(value, reader, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  if (reader.language === 'en') return `${amount} ${name}`;
  /* Read from the right, with the amount and the name each kept apart. Otherwise a minus sign or a Latin name such as US$ moves the name to the other side. */
  return `\u200F\u2068${amount}\u2069 \u2068${name}\u2069`;
};

/** `2026-12-22` and `2026-12-22T10:30` are read as written, without a time zone. A value that ends in Z or an offset is shown in the time of the device. */
const toDate = (value: string | Date): Date => {
  if (value instanceof Date) return value;
  return new Date(value.length === 10 ? `${value}T00:00` : value);
};

/** `22/12/2026`. Show it inside `.lz-num .lz-ltr`. */
export const formatDate = (value: string | Date, reader: Reader): string => withoutMarks(dates(reader, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(toDate(value)));

/** `10:30`, on 24 hours. */
export const formatTime = (value: string | Date, reader: Reader): string => withoutMarks(dates(reader, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(toDate(value)));

/** One unit, date first. Show it inside `.lz-num .lz-ltr`, or the time stands before the date in Arabic. */
export const formatDateTime = (value: string | Date, reader: Reader): string => `${formatDate(value, reader)} ${formatTime(value, reader)}`;

/** `22 ديسمبر 2026` */
export const formatLongDate = (value: string | Date, reader: Reader): string => dates(reader, { day: 'numeric', month: 'long', year: 'numeric' }).format(toDate(value));

/** Umm al-Qura, as a second date beside the Gregorian one, always with its year and era: `13 رجب 1448 هـ` */
export const formatHijri = (value: string | Date, reader: Reader): string => {
  const text = dates(reader, { day: 'numeric', month: 'long', year: 'numeric' }, 'islamic-umalqura').format(toDate(value));
  return `${text.replace(/\s*(AH|هـ)\s*$/, '')} ${reader.language === 'ar' ? 'هـ' : 'AH'}`;
};

/** `قبل 5 دقائق`, `أمس`. From a week on, the long date. */
export const formatAgo = (value: string | Date, now: string | Date, reader: Reader): string => {
  const minutes = Math.round((toDate(value).getTime() - toDate(now).getTime()) / 60_000);
  const size = Math.abs(minutes);
  const relative = once('relative', locale(reader), {}, () => new Intl.RelativeTimeFormat(locale(reader), { numeric: 'auto' }));
  if (size < 60) return relative.format(minutes, 'minute');
  if (size < 1440) return relative.format(Math.round(minutes / 60), 'hour');
  if (size < 10_080) return relative.format(Math.round(minutes / 1440), 'day');
  return formatLongDate(value, reader);
};

/** The forms of a counted word. Arabic has six, English two. `#` stands for the number. */
export type CountForms = { ar: Record<Intl.LDMLPluralRule, string>; en: { one: string; other: string } };

/** `طلب واحد`, `طلبان`, `3 طلبات`, `11 طلبًا`, `100 طلب` */
export const formatCount = (count: number, forms: CountForms, reader: Reader): string => {
  const form = once('plural', reader.language, {}, () => new Intl.PluralRules(reader.language)).select(count);
  const text = reader.language === 'ar' ? forms.ar[form] : forms.en[form === 'one' ? 'one' : 'other'];
  return text.replace('#', formatNumber(count, reader));
};

/** Compares two texts for sorting a short list in the browser. Long lists are sorted by the database. */
export const compareTexts = (language: Language): ((a: string, b: string) => number) => once('sort', language, {}, () => new Intl.Collator(language, { numeric: true })).compare;

/** Two letters for a person or a company without a picture. The article ال is skipped. The space keeps Arabic letters apart. */
export const initials = (name: string): string =>
  name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => [...word.replace(/^ال(?=..)/, '')][0])
    .join(' ');
