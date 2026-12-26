import type { Tone } from '@lozema/react';
import type { IconName } from '@lozema/core';
import type { ViewsData } from '../../Shared/views.ts';

export interface Product {
  ProductId: number;
  Code: string;
  ArabicName: string;
  EnglishName?: string;
  CategoryId: number;
  CategoryArabicName?: string;
  CategoryEnglishName?: string;
  Status: string;
  /** Before tax. */
  Price: number;
  /** Missing without the right to see it, too. */
  Cost?: number;
  TaxRate: number;
  /** On hand in all warehouses. */
  Stock: number;
  Reserved: number;
  /** On hand and not reserved. */
  Available: number;
  LowStockLimit?: number;
  StockState: string;
  AvailableSince?: string;
  Note?: string;
  LastChanged: string;
  LastChangedBy?: string;
  Version?: number;
  /** What the reader marked: flag, favorite, or both with a comma between them. */
  Marks?: string;
}
export interface Category { CategoryId: number; ArabicName: string; EnglishName?: string }
export interface StatusChange { ProductId: number; Status: string; WasStatus?: string }
export interface Failure { ProductId: number; Code?: string; ArabicName?: string; EnglishName?: string; Message: string }
/** What a column of an imported file can fill. `Also` has the title in the other language. */
export interface ImportColumn { Id: string; Title: string; Also: string[]; Required: boolean }
/** ProductPageModel of the server. */
export interface PageData { Statuses: Record<string, string>; StockStates: Record<string, string>; MayEdit: boolean; MayPrice: boolean; MaySeeCost: boolean; MayStock: boolean; MaySeeMovements: boolean; MayDelete: boolean; Views?: ViewsData; ImportFields?: ImportColumn[] }

export const CURRENCY = 'SAR';
export const STATUS_LOOK: Record<string, { tone: Tone; icon: IconName }> = { active: { tone: 'success', icon: 'check' }, draft: { tone: 'info', icon: 'edit' }, stopped: { tone: 'neutral', icon: 'stop' } };
/** Enough stock needs no mark. */
export const STOCK_LOOK: Record<string, { tone: Tone; icon: IconName }> = { low: { tone: 'warning', icon: 'alert' }, out: { tone: 'danger', icon: 'info' } };

/** Without an English name the Arabic one is shown. */
export const nameIn = (language: string, one: { ArabicName?: string | undefined; EnglishName?: string | undefined }): string => (language === 'en' ? one.EnglishName : undefined) ?? one.ArabicName ?? '';

export const hasMark = ({ Marks = '' }: Product, kind: 'flag' | 'favorite'): boolean => Marks.split(',').includes(kind);

/** The server takes 100 products in one request. */
export const MOST = 100;
export const inParts = <Item,>(items: readonly Item[]): Item[][] => Array.from({ length: Math.ceil(items.length / MOST) }, (_, i) => items.slice(i * MOST, (i + 1) * MOST));

/** Sent back to undo a change. A product that somebody changed again since then is left alone. */
export const undoOf = (changes: readonly StatusChange[]): StatusChange[] => changes.map(({ ProductId, Status, WasStatus }) => ({ ProductId, Status: WasStatus!, WasStatus: Status }));
