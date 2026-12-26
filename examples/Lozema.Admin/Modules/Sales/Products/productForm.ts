import type { Product } from './products.ts';

/** What a person can change on the page of a product. An empty text is '' and an empty number or date is null. */
export interface ProductForm {
  ArabicName: string;
  EnglishName: string;
  Code: string;
  CategoryId: number | null;
  Status: string;
  /** As 2026-12-22. */
  AvailableSince: string | null;
  Note: string;
  /** Before tax. */
  Price: number | null;
  Cost: number | null;
  TaxRate: number;
  /** Only of a new product. Later the stock changes by what happens to the goods. */
  OpeningStock: number | null;
  LowStockLimit: number | null;
}
export type FieldName = keyof ProductForm;

export const NEW_PRODUCT: ProductForm = { ArabicName: '', EnglishName: '', Code: '', CategoryId: null, Status: 'draft', AvailableSince: null, Note: '', Price: null, Cost: null, TaxRate: 15, OpeningStock: 0, LowStockLimit: null };
export const SECTIONS = {
  basics: ['ArabicName', 'EnglishName', 'Code', 'CategoryId', 'Status', 'AvailableSince', 'Note'],
  price: ['Price', 'Cost', 'TaxRate'],
  stock: ['OpeningStock', 'LowStockLimit'],
} as const satisfies Record<string, readonly FieldName[]>;
export type SectionName = keyof typeof SECTIONS;
export const SECTION_NAMES = Object.keys(SECTIONS) as SectionName[];
/** In the order of the page. */
export const FIELDS: readonly FieldName[] = SECTION_NAMES.flatMap(name => [...SECTIONS[name]]);
export const isField = (name: string | undefined): name is FieldName => name !== undefined && Object.hasOwn(NEW_PRODUCT, name);
export const sectionOf = (field: FieldName): SectionName => SECTION_NAMES.find(name => (SECTIONS[name] as readonly FieldName[]).includes(field))!;

export const formOf = (product: Product): ProductForm => ({
  ArabicName: product.ArabicName,
  EnglishName: product.EnglishName ?? '',
  Code: product.Code,
  CategoryId: product.CategoryId,
  Status: product.Status,
  AvailableSince: product.AvailableSince?.slice(0, 10) ?? null,
  Note: product.Note ?? '',
  Price: product.Price,
  Cost: product.Cost ?? null,
  TaxRate: product.TaxRate,
  OpeningStock: null,
  LowStockLimit: product.LowStockLimit ?? null,
});

export const changedFields = (from: ProductForm, to: ProductForm): FieldName[] => FIELDS.filter(field => from[field] !== to[field]);
/** Only what differs is sent, so a person without the right to a field can save the others. */
export const changes = (from: ProductForm, to: ProductForm): Partial<ProductForm> => Object.fromEntries(changedFields(from, to).map(field => [field, to[field]]));

/** Required fields that are empty. */
export const missingFields = (form: ProductForm): FieldName[] => (['ArabicName', 'Code', 'CategoryId', 'Price'] as const).filter(field => (typeof form[field] === 'string' ? !form[field].trim() : form[field] === null));

/**
 * Somebody else saved while this person was typing. What this person changed stays, and everything else becomes what is saved now.
 * `both` are the fields that both of them changed: saving again would overwrite the other person there.
 */
export function mergeOver(before: ProductForm, mine: ProductForm, theirs: ProductForm): { form: ProductForm; both: FieldName[] } {
  const own = changedFields(before, mine);
  return { form: { ...theirs, ...changes(before, mine) }, both: own.filter(field => theirs[field] !== before[field] && theirs[field] !== mine[field]) };
}

/** What a customer pays, rounded to the hundredth. Null while the price is empty. */
export const priceWithTax = ({ Price, TaxRate }: Pick<ProductForm, 'Price' | 'TaxRate'>): number | null => (Price === null ? null : Math.round((Math.round(Price * 100) * (100 + TaxRate)) / 100) / 100);
