import { allOf, toCriteria, type FieldKind, type ListCriteria } from '@lozema/bridge/lists';
import type { Tone } from '@lozema/react';
import type { FilterCondition, FilterField } from '@lozema/react/conditions';
import type { DateRule } from '@lozema/react/dynamic-dates';
import { fieldsOf, NOTHING, type Asked } from '../../Shared/conditions.ts';
import { toAddress } from '../../Shared/days.ts';
import type { ViewsData } from '../../Shared/views.ts';
import type { Money, MoneyRights } from './money.ts';

export interface OrderLine { OrderLineId: number; ProductId?: number; ProductArabicName?: string; ProductEnglishName?: string; Quantity: number; Price: number; Shipped?: number; Cancelled?: number; Reserved?: number; Returned?: number }
export interface Order {
  OrderId: number;
  CustomerName: string;
  CustomerEmail?: string;
  CustomerLanguage?: string;
  OrderDate: string;
  Status: string;
  Payment: string;
  /** With discount, tax and shipping. */
  Total: number;
  /** Of the whole order, before tax. Only in a single order, not in a list. */
  Discount?: number;
  /** Tax included. */
  Shipping?: number;
  LineCount?: number;
  Version: number;
  Lines?: OrderLine[];
}
/** OrderPageModel of the server. */
export interface PageData extends MoneyRights { OrderId?: number; Statuses: Record<string, string>; MoneyKinds: Record<string, string>; Languages: Record<string, string>; MayChange: boolean; MayEdit: boolean; MayCancel: boolean; MayReturn: boolean; MayApproveReturns: boolean; ReturnStatuses: Record<string, string>; Views?: ViewsData }
/** In the language of the page. An order keeps its lines when a product is deleted. */
export const productName = (line: OrderLine, language: string): string | undefined => (language === 'en' ? line.ProductEnglishName : null) ?? line.ProductArabicName;

export const CURRENCY = 'SAR';
export const TONES: Record<string, Tone> = { new: 'neutral', confirmed: 'info', packing: 'warning', shipped: 'info', done: 'success', cancelled: 'neutral' };
export const STEPS = ['new', 'confirmed', 'packing', 'shipped', 'done'];

/** What the services of an order answer: the order and everything that happened to its goods. */
export interface Part { OrderLineId: number; Quantity: number; Sellable?: number; Damaged?: number }
export interface Shipment { ShipmentId: number; WarehouseId: number; ShippedDate: string; ShippedBy?: string; DeliveredDate?: string; DeliveredBy?: string; Lines: Part[] }
export interface Return { ReturnId: number; WarehouseId: number; Status: string; Reason?: string; InsertDate: string; DecidedDate?: string; DecidedBy?: string; Lines: Part[] }
export interface Warehouse { WarehouseId: number; ArabicName: string; EnglishName?: string; IsDefault: boolean; IsActive: boolean }
export interface OrderState { Order: Order; Reservations: { OrderLineId: number; WarehouseId: number; Quantity: number }[]; Shipments: Shipment[]; Returns: Return[]; Warehouses: Warehouse[]; Money: Money }

/** One line in a dialog that asks for quantities. */
export interface Choice { line: OrderLine; most: number }
const sumOf = (parts: readonly { Quantity: number }[]): number => parts.reduce((sum, part) => sum + part.Quantity, 0);
const choices = ({ Order: { Lines = [] } }: OrderState, most: (line: OrderLine) => number): Choice[] => Lines.map(line => ({ line, most: most(line) })).filter(one => one.most > 0);

/** Neither shipped nor cancelled. */
export const openOf = (line: OrderLine): number => line.Quantity - (line.Shipped ?? 0) - (line.Cancelled ?? 0);
export const reservedIn = (state: OrderState, warehouse: number): Choice[] =>
  choices(state, line => sumOf(state.Reservations.filter(one => one.OrderLineId === line.OrderLineId && one.WarehouseId === warehouse)));
/** Where something of the order waits, in the order of the server: the default one first. */
export const shipsFrom = (state: OrderState): Warehouse[] => state.Warehouses.filter(one => state.Reservations.some(held => held.WarehouseId === one.WarehouseId));
export const cancellable = (state: OrderState): Choice[] => (['new', 'confirmed', 'packing'].includes(state.Order.Status) ? choices(state, openOf) : []);
/** Shipped and not on a return that counts. A refused one does not. */
export const returnable = (state: OrderState): Choice[] => choices(state, line => (line.Shipped ?? 0) - (line.Returned ?? 0));
/** Only an order from before the reservations can have such a part. */
export const isShort = ({ Order: { Status, Lines = [] }, Reservations }: OrderState): boolean =>
  (Status === 'confirmed' || Status === 'packing') && Lines.reduce((sum, line) => sum + openOf(line), 0) > sumOf(Reservations);
/** The state before, as long as nothing has left the house. */
export const stepBefore = ({ Order: { Status, Lines = [] } }: OrderState): string | null =>
  (Status === 'confirmed' || Status === 'packing') && Lines.every(line => openOf(line) === line.Quantity) ? STEPS[STEPS.indexOf(Status) - 1]! : null;

/** Added in the smallest unit of money, so that no part of a cent is made up. */
export const cents = (amount: number): number => Math.round(amount * 100);
export const lineTotal = (line: OrderLine): number => (cents(line.Price) * line.Quantity) / 100;
const KINDS: Record<string, FieldKind> = { OrderId: 'number', CustomerName: 'text', OrderDate: 'moment', Status: 'choice', Payment: 'choice', LineCount: 'number', Total: 'number' };
export const orderFields = (title: (field: string) => string, { Statuses, Payments }: Pick<PageData, 'Statuses' | 'Payments'>) => fieldsOf(KINDS, title, { Status: Statuses, Payment: Payments });
/** What a person can include or leave out by. The server checks every name again. */
export const conditionFields = (title: (field: string) => string, { Payments }: Pick<PageData, 'Payments'>): FilterField[] => [
  { name: 'Payment', text: title('Payment'), type: 'choice', items: Object.entries(Payments).map(([value, text]) => ({ value, text })) },
  { name: 'CustomerName', text: title('CustomerName'), type: 'text' },
  { name: 'Total', text: title('Total'), type: 'number' },
  { name: 'LineCount', text: title('LineCount'), type: 'number' },
];

/** The filters that stand above the list until a person chooses others. */
export const USUAL_FILTERS: readonly string[] = ['period', 'Payment'];
export const GROUPS = ['Status', 'Payment', 'CustomerName'];

/** `q` is what stands in the search field, and `asked` is what it means. */
export interface Filters {
  q: string;
  asked: Asked;
  status: string | null;
  /** Kept as a rule: "last 30 days" in a saved view gives new dates each day. */
  period: DateRule | null;
  /** Conditions on one field each. */
  where: readonly FilterCondition[];
  /** What the period and the conditions mean for the server. Asked for each request, because a period moves with the days. */
  criteria: (() => ListCriteria | undefined) | null;
  groups: string[];
}
export const NO_FILTERS: Filters = { q: '', asked: NOTHING, status: null, period: null, where: [], criteria: null, groups: [] };
/** Whether an address has a period or conditions. `readMore` of `orderConditions.ts` reads them: most pages open without. */
export const hasMore = (address: string): boolean => MORE.some(name => new URLSearchParams(address).has(name));
const MORE = ['from', 'to', 'period', 'where'];
/** Without `asked`, and without what `hasMore` tells of. */
export function readFilters(address: string, statuses: readonly string[]): Filters {
  const given = new URLSearchParams(address);
  const status = given.get('status');
  return { ...NO_FILTERS, q: given.get('q') ?? '', status: status && statuses.includes(status) ? status : null, groups: [...new Set(given.get('groups')?.split(','))].filter(group => GROUPS.includes(group)) };
}

/** Fixed days stand in the address as days, so the links from before still work. */
export function writeFilters({ q, status, period, where, groups }: Filters): string {
  const days = period?.kind === 'between' ? { from: period.from, to: period.to } : period?.kind === 'since' ? { from: period.date } : period?.kind === 'until' ? { to: period.date } : { period: period && JSON.stringify(period) };
  return toAddress({ q, status, ...days, where: where.length ? JSON.stringify(where) : null, groups: groups.join(',') });
}

/** An address as this page writes it, for a view that was saved long ago. */
export function tidied(address: string, statuses: readonly string[]): string {
  const [given, tidy] = [address, writeFilters(readFilters(address, statuses))].map(one => new URLSearchParams(one)) as [URLSearchParams, URLSearchParams];
  for (const name of MORE) for (const value of given.getAll(name)) tidy.set(name, value);
  return `?${tidy}`;
}

export function toRequest({ asked, status, criteria: more }: Filters, zone: string): { ContainsText: string; EqualityFilter: Record<string, string>; Criteria?: ListCriteria } {
  const criteria = allOf([more?.(), toCriteria(asked.filters, KINDS, zone)]);
  return { ContainsText: asked.text, EqualityFilter: status ? { Status: status } : {}, ...(criteria ? { Criteria: criteria } : {}) };
}
