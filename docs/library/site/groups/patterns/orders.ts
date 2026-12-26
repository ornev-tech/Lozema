/* Invented orders. No name or number belongs to anybody. */
import type { Tone } from '@lozema/react';
import type { Both } from './words';

export interface Order { id: string; customer: Both; date: string; status: 'new' | 'packing' | 'shipped' | 'done' | 'cancelled'; total: number }
export const statuses: Record<Order['status'], { name: Both; tone: Tone }> = {
  new: { name: ['جديد', 'New'], tone: 'info' },
  packing: { name: ['قيد التجهيز', 'Processing'], tone: 'warning' },
  shipped: { name: ['مشحون', 'Shipped'], tone: 'info' },
  done: { name: ['تم التسليم', 'Delivered'], tone: 'success' },
  cancelled: { name: ['ملغي', 'Cancelled'], tone: 'neutral' },
};
const customers: readonly Both[] = [['شركة النور للتجارة', 'Al Noor Trading'], ['مؤسسة الأفق', 'Horizon Est.'], ['أحمد إبراهيم', 'Ahmed Ibrahim'], ['Blue Office LLC', 'Blue Office LLC'], ['شركة الواحة', 'Oasis Co.'], ['سارة خليل', 'Sara Khalil']];
const statusIds = ['new', 'packing', 'shipped', 'done', 'cancelled'] as const;
export const allOrders: readonly Order[] = Array.from({ length: 23 }, (_, i) => ({
  id: String(10760 - i),
  customer: customers[(i * 5) % customers.length]!,
  date: `2026-12-${String(22 - Math.floor(i / 2)).padStart(2, '0')}`,
  status: statusIds[(i * 3) % statusIds.length]!,
  total: ((i * 737) % 4900) + 125.5,
}));
