/* Invented people. No name or address belongs to anybody. */
import type { Both } from './words';

export interface Employee { id: string; name: Both; email: string; roles: readonly RoleId[]; active: boolean; seen: string | null }
export const roles: Record<'admin' | 'sales' | 'stock' | 'audit', Both> = { admin: ['مدير النظام', 'Administrator'], sales: ['المبيعات', 'Sales'], stock: ['المخزون', 'Stock'], audit: ['المراجعة', 'Audit'] };
export type RoleId = keyof typeof roles;
export const me = 'mona';
export const allPeople: readonly Employee[] = [
  { id: 'mona', name: ['منى أحمد', 'Mona Ahmed'], email: 'mona@example.com', roles: ['admin'], active: true, seen: '2026-12-22T11:55:00Z' },
  { id: 'omar', name: ['عمر سالم', 'Omar Salem'], email: 'omar@example.com', roles: ['sales', 'stock'], active: true, seen: '2026-12-22T09:10:00Z' },
  { id: 'layla', name: ['ليلى حسن', 'Layla Hassan'], email: 'layla@example.com', roles: ['audit'], active: true, seen: '2026-12-20T14:30:00Z' },
  { id: 'james', name: ['James Carter', 'James Carter'], email: 'james@example.com', roles: ['sales'], active: false, seen: '2026-11-02T08:00:00Z' },
  { id: 'huda', name: ['هدى يوسف', 'Huda Youssef'], email: 'huda@example.com', roles: ['stock'], active: true, seen: null },
];
