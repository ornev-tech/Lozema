import type { ServiceResponse } from '@serenity-is/corelib';
import type { Board, PartKey } from './board.ts';

export interface Figures { Orders: number; Total: number; Average: number }
export interface Point { FirstDay: string; LastDay: string; Orders: number; Total: number }
/** How many orders have come at least so far. */
export interface ProgressResponse extends ServiceResponse { Placed: number; Confirmed: number; Packing: number; Shipped: number; Delivered: number }
export interface SalesResponse extends ServiceResponse { Current: Figures; Previous: Figures; Points: Point[]; PreviousPoints: Point[] }
export interface CategorySales { CategoryId: number; ArabicName: string; EnglishName?: string; Total: number }
/** DashboardPageModel of the server. */
export interface PageData { OrderStatuses: Record<string, string>; StockStates: Record<string, string>; AuditActions: Record<string, string>; RecordTypes: Record<string, string>; Allowed: PartKey[]; Board?: Board }

export const PERIODS = ['7', '30', '90', '365'] as const;
export type Period = (typeof PERIODS)[number];
/** The period of the address, else the one chosen last, else 30 days. */
export const readPeriod = (address: string, last: string | null): Period => {
  const known = (value: string | null) => PERIODS.find(period => period === value);
  return known(new URLSearchParams(address).get('days')) ?? known(last) ?? '30';
};

/** By how much it grew, as a share. Nothing can be said when there was nothing before. */
export const growth = (now: number, before: number): number | null => (before > 0 ? (now - before) / before : null);

/** The days, the first day of each week, or the names of the months. */
export const partNames = (points: readonly Point[], period: Period, language: 'ar' | 'en'): string[] => {
  const days = points.map(point => point.FirstDay.slice(0, 10));
  if (period !== '365') return days;
  const month = new Intl.DateTimeFormat(`${language}-u-ca-gregory`, { month: 'short', timeZone: 'UTC' });
  return days.map(day => month.format(new Date(day)));
};

/** The orders that the figures count, in the list of orders. */
export const ordersOf = (points: readonly Point[]): string => (points.length ? `orders?${new URLSearchParams({ from: points[0]!.FirstDay.slice(0, 10), to: points.at(-1)!.LastDay.slice(0, 10) })}` : 'orders');
