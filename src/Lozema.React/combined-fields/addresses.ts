import type { Language } from '@lozema/core';
import { withPlainDigits } from './digits';
import { wordsOf, type Words } from './words';

/** One address. A country uses only the parts that belong to it. */
export interface Address {
  /** As two letters, such as SA. */
  country: string;
  building?: string | undefined;
  street?: string | undefined;
  district?: string | undefined;
  city?: string | undefined;
  /** The region, governorate or emirate. */
  region?: string | undefined;
  postalCode?: string | undefined;
  /** The second number of a Saudi address, four digits. */
  secondary?: string | undefined;
  unit?: string | undefined;
  floor?: string | undefined;
  /** The Saudi address in eight signs, such as RRRD2929. */
  short?: string | undefined;
  box?: string | undefined;
  /** What helps the driver, such as "beside the pharmacy". */
  landmark?: string | undefined;
}
export type AddressPartName = Exclude<keyof Address, 'country'>;
export type AddressProblem = 'missing' | 'wrong';

export interface AddressPart {
  name: AddressPartName;
  label: { ar: string; en: string };
  required?: boolean | undefined;
  /** Takes a whole line of the form. */
  wide?: boolean | undefined;
  /** How many digits it has. More than one number: any of them. */
  digits?: readonly number[] | undefined;
  /** The only values, by the id that is saved. */
  choices?: readonly { id: string; ar: string; en: string }[] | undefined;
  /** What the browser may fill in from the saved addresses of the person. */
  fill?: string | undefined;
}
export interface AddressFormat {
  parts: readonly AddressPart[];
  /** The lines of a label, each with the parts that stand on it. */
  lines: readonly (readonly AddressPartName[])[];
}

const part = (name: AddressPartName, word: keyof Words, more: Omit<AddressPart, 'name' | 'label'> = {}): AddressPart => ({ name, label: { ar: wordsOf('ar')[word], en: wordsOf('en')[word] }, ...more });
const choices = (list: string) => list.split('|').map(one => {
  const [id = '', ar = '', en = ''] = one.split(':');
  return { id, ar, en };
});

const regions = choices('SA-01:الرياض:Riyadh|SA-02:مكة المكرمة:Makkah|SA-03:المدينة المنورة:Madinah|SA-04:الشرقية:Eastern Province|SA-05:القصيم:Qassim|SA-06:حائل:Hail|SA-07:تبوك:Tabuk|SA-08:الحدود الشمالية:Northern Borders|SA-09:جازان:Jazan|SA-10:نجران:Najran|SA-11:الباحة:Al Bahah|SA-12:الجوف:Al Jawf|SA-14:عسير:Asir');
const governorates = choices('EG-C:القاهرة:Cairo|EG-GZ:الجيزة:Giza|EG-ALX:الإسكندرية:Alexandria|EG-KB:القليوبية:Qalyubia|EG-DK:الدقهلية:Dakahlia|EG-SHR:الشرقية:Sharqia|EG-GH:الغربية:Gharbia|EG-MNF:المنوفية:Monufia|EG-BH:البحيرة:Beheira|EG-KFS:كفر الشيخ:Kafr El Sheikh|EG-DT:دمياط:Damietta|EG-PTS:بورسعيد:Port Said|EG-IS:الإسماعيلية:Ismailia|EG-SUZ:السويس:Suez|EG-FYM:الفيوم:Faiyum|EG-BNS:بني سويف:Beni Suef|EG-MN:المنيا:Minya|EG-AST:أسيوط:Asyut|EG-SHG:سوهاج:Sohag|EG-KN:قنا:Qena|EG-LX:الأقصر:Luxor|EG-ASN:أسوان:Aswan|EG-BA:البحر الأحمر:Red Sea|EG-WAD:الوادي الجديد:New Valley|EG-MT:مطروح:Matrouh|EG-SIN:شمال سيناء:North Sinai|EG-JS:جنوب سيناء:South Sinai');
const emirates = choices('AE-AZ:أبوظبي:Abu Dhabi|AE-DU:دبي:Dubai|AE-SH:الشارقة:Sharjah|AE-AJ:عجمان:Ajman|AE-UQ:أم القيوين:Umm Al Quwain|AE-RK:رأس الخيمة:Ras Al Khaimah|AE-FU:الفجيرة:Fujairah');

/** The countries whose parts are known. Every other one gets the general form. */
export const addressCountries: Readonly<Record<string, AddressFormat>> = {
  SA: {
    parts: [part('short', 'shortAddress', { wide: true }), part('building', 'building', { required: true, digits: [4] }), part('street', 'street', { required: true, fill: 'address-line1' }), part('district', 'district', { required: true }), part('city', 'city', { required: true, fill: 'address-level2' }), part('postalCode', 'postalCode', { required: true, digits: [5], fill: 'postal-code' }), part('secondary', 'secondary', { digits: [4] }), part('region', 'region', { choices: regions }), part('unit', 'unitNumber')],
    lines: [['building', 'street'], ['unit'], ['district'], ['city', 'postalCode', 'secondary'], ['region'], ['short']],
  },
  EG: {
    parts: [part('region', 'governorate', { required: true, choices: governorates, fill: 'address-level1' }), part('city', 'city', { required: true, fill: 'address-level2' }), part('district', 'district'), part('street', 'street', { required: true, fill: 'address-line1' }), part('building', 'building', { required: true }), part('floor', 'floor'), part('unit', 'apartment'), part('postalCode', 'postalCode', { digits: [5, 7], fill: 'postal-code' }), part('landmark', 'landmark', { wide: true })],
    lines: [['building', 'street'], ['floor', 'unit'], ['district'], ['city'], ['region', 'postalCode'], ['landmark']],
  },
  AE: {
    parts: [part('region', 'emirate', { required: true, choices: emirates, fill: 'address-level1' }), part('city', 'city', { fill: 'address-level2' }), part('district', 'district', { required: true }), part('street', 'street', { required: true, fill: 'address-line1' }), part('building', 'building', { required: true }), part('unit', 'unitNumber'), part('box', 'box'), part('landmark', 'landmark', { wide: true })],
    lines: [['building', 'street'], ['unit'], ['district'], ['city'], ['region'], ['box'], ['landmark']],
  },
};
const general: AddressFormat = {
  parts: [part('street', 'line', { required: true, wide: true, fill: 'address-line1' }), part('unit', 'unitNumber', { fill: 'address-line2' }), part('city', 'city', { required: true, fill: 'address-level2' }), part('region', 'region', { fill: 'address-level1' }), part('postalCode', 'postalCode', { fill: 'postal-code' })],
  lines: [['street'], ['unit'], ['city', 'region', 'postalCode']],
};
export const formatOf = (country: string, formats: Readonly<Record<string, AddressFormat>> = {}): AddressFormat => formats[country] ?? addressCountries[country] ?? general;

/* These hold numbers or signs that are the same in both languages. */
export const isCode = (one: AddressPart) => Boolean(one.digits) || one.name === 'short' || one.name === 'box' || one.name === 'postalCode';

/** The parts that are missing or cannot be right. That a street exists is not checked. */
export const checkAddress = (address: Address, formats?: Readonly<Record<string, AddressFormat>>): Partial<Record<AddressPartName, AddressProblem>> => {
  const problems: Partial<Record<AddressPartName, AddressProblem>> = {};
  for (const one of formatOf(address.country, formats).parts) {
    const value = withPlainDigits(address[one.name] ?? '');
    if (!value) {
      if (one.required) problems[one.name] = 'missing';
    } else if (one.digits ? !/^\d+$/.test(value) || !one.digits.includes(value.length) : one.name === 'short' ? !/^[a-z]{4}\d{4}$/i.test(value) : one.choices ? !one.choices.some(choice => choice.id === value) : false) problems[one.name] = 'wrong';
  }
  return problems;
};

/** The lines of a label, in the order of the country. The country itself is the last one. */
export const addressLines = (address: Address, language: Language, formats?: Readonly<Record<string, AddressFormat>>): string[] => {
  const { parts, lines } = formatOf(address.country, formats);
  const words = wordsOf(language);
  const written = (name: AddressPartName) => {
    const value = address[name]?.trim();
    if (!value) return '';
    const one = parts.find(candidate => candidate.name === name);
    const choice = one?.choices?.find(candidate => candidate.id === value)?.[language];
    /* A number alone does not say what it counts. */
    return choice ?? (one && (name === 'floor' || name === 'unit' || name === 'box') ? `${one.label[language]} ${value}` : value);
  };
  const country = new Intl.DisplayNames(language, { type: 'region' }).of(address.country) ?? address.country;
  const all = lines.map(line => line.map(written).filter(Boolean).join(line.includes('floor') ? words.country === 'Country' ? ', ' : '، ' : ' ')).filter(Boolean);
  return all.length ? [...all, country] : [];
};
