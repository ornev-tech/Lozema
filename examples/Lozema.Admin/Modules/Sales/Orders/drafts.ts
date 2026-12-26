import { cents, openOf, type Order } from './orders.ts';

/** One product of a draft. The price is the one that was agreed when it was added. */
export interface DraftLine { ProductId: number; ArabicName: string; EnglishName?: string | undefined; Price: number; TaxRate: number; Available: number; Quantity: number | null }
export interface DraftForm { CustomerName: string; CustomerEmail: string; CustomerLanguage: string; Payment: string | null; Lines: DraftLine[]; Discount: number | null; Shipping: number | null }
type Sold = Pick<DraftLine, 'ProductId' | 'ArabicName' | 'EnglishName' | 'Price' | 'TaxRate' | 'Available'>;

/** `amount * part / whole`, rounded to a full cent. As whole numbers, because the product can be larger than a number keeps exactly. */
const share = (amount: number, part: number, whole: number): number => (whole ? Number((2n * BigInt(amount) * BigInt(part) + BigInt(whole)) / (2n * BigInt(whole))) : 0);
/** The same sum as OrderDrafts.Amounts on the server: each line carries its part of the discount, and the tax of what is left is rounded line by line. */
export function draftSums(lines: readonly DraftLine[], discount: number | null = 0, shipping: number | null = 0): { net: number; discount: number; tax: number; shipping: number; total: number } {
  const amounts = lines.map(line => cents(line.Price) * (line.Quantity ?? 0));
  const net = amounts.reduce((sum, amount) => sum + amount, 0);
  const off = Math.min(cents(discount ?? 0), net);
  const extra = cents(shipping ?? 0);
  let [until, given, tax] = [0, 0, 0];
  lines.forEach(({ TaxRate }, at) => {
    until += amounts[at]!;
    const part = share(off, until, net) - given;
    given += part;
    tax += Math.round(((amounts[at]! - part) * TaxRate) / 100);
  });
  return { net: net / 100, discount: off / 100, tax: tax / 100, shipping: extra / 100, total: (net - off + tax + extra) / 100 };
}
/** What was chosen, with the quantity and the price of those that were there before. */
export const withChosen = (lines: readonly DraftLine[], chosen: readonly Sold[]): DraftLine[] =>
  chosen.map(({ ProductId, ArabicName, EnglishName, Price, TaxRate, Available }) => lines.find(line => line.ProductId === ProductId) ?? { ProductId, ArabicName, EnglishName, Price, TaxRate, Available, Quantity: 1 });
/** A stored draft with what is known of its products now. A product that was deleted or cancelled is not in it, and one that stands there twice is one line. */
export function draftOf(order: Order, products: readonly Sold[]): DraftForm {
  const lines: DraftLine[] = [];
  for (const line of order.Lines ?? []) {
    const Quantity = openOf(line);
    if (!Quantity) continue;
    const product = products.find(one => one.ProductId === line.ProductId);
    const same = lines.find(one => one.ProductId === line.ProductId);
    if (same) same.Quantity = (same.Quantity ?? 0) + Quantity;
    else if (product) lines.push({ ...withChosen([], [product])[0]!, Price: line.Price, Quantity });
  }
  return {
    CustomerName: order.CustomerName, CustomerEmail: order.CustomerEmail ?? '', CustomerLanguage: order.CustomerLanguage ?? 'ar', Payment: order.Payment, Lines: lines,
    Discount: order.Discount || null, Shipping: order.Shipping || null,
  };
}
