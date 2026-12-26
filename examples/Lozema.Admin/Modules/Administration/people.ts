import { toCriteria, type FieldKind, type ListCriteria } from '@lozema/bridge/lists';
import { fieldsOf, NOTHING, type Asked } from '../Shared/conditions.ts';
import { toAddress } from '../Shared/days.ts';
import type { ViewsData } from '../Shared/views.ts';

export interface Person {
  UserId: number;
  Username: string;
  DisplayName: string;
  Email?: string;
  IsActive: number;
  /** One on each line. */
  RoleNames?: string;
  HasSecondFactor?: boolean;
  LastSignIn?: string;
}
export interface Role { RoleId: number; RoleKey: string; RoleName: string; PeopleCount?: number }
/** PeoplePageModel of the server. */
export interface PageData { OwnId: number; AdministratorKey: string; Groups: { Name: string; Rights: Record<string, string> }[]; PasswordRules: { Text: string; Pattern: string }[]; Warehouses?: Record<string, string>; Views?: ViewsData }

const KINDS: Record<string, FieldKind> = { DisplayName: 'text', Username: 'text', Email: 'text', RoleNames: 'text', IsActive: 'key', HasSecondFactor: 'key', LastSignIn: 'moment' };
export const personFields = (title: (field: string) => string, text: (key: string) => string) =>
  fieldsOf(KINDS, title, { IsActive: { 1: text('Active'), 0: text('Off') }, HasSecondFactor: { true: text('On'), false: text('NotOn') } });

/** `q` is what stands in the search field, and `asked` is what it means. */
export interface Filters { q: string; asked: Asked; role: string | null; status: string | null }
export const NO_FILTERS: Filters = { q: '', asked: NOTHING, role: null, status: null };
/** Without `asked`, which needs the reader of conditions. */
export function readFilters(address: string): Filters {
  const given = new URLSearchParams(address);
  const [role, status] = [given.get('role'), given.get('status')];
  return { q: given.get('q') ?? '', asked: NOTHING, role: role && /^\d{1,9}$/.test(role) ? role : null, status: status === 'active' || status === 'off' ? status : null };
}
export const writeFilters = ({ q, role, status }: Filters): string => toAddress({ q, role, status });
export function toRequest({ asked, role, status }: Filters, zone: string): { ContainsText: string; EqualityFilter: Record<string, number>; RoleId: number | null; Criteria?: ListCriteria } {
  const criteria = toCriteria(asked.filters, KINDS, zone);
  return { ContainsText: asked.text, EqualityFilter: status ? { IsActive: status === 'active' ? 1 : 0 } : {}, RoleId: role ? Number(role) : null, ...(criteria ? { Criteria: criteria } : {}) };
}

export interface PersonForm { Username: string; DisplayName: string; Email: string; Password: string; IsActive: boolean; Roles: number[]; Warehouses: number[]; Rights: Record<string, boolean> }
export const NEW_PERSON: PersonForm = { Username: '', DisplayName: '', Email: '', Password: '', IsActive: true, Roles: [], Warehouses: [], Rights: {} };

export const sameSet = (a: readonly (string | number)[], b: readonly (string | number)[]): boolean => a.length === b.length && a.every(one => b.includes(one));
export const sameRights = (a: Record<string, boolean>, b: Record<string, boolean>): boolean => sameSet(Object.entries(a).map(String), Object.entries(b).map(String));

/** The fields of the account that differ from what is saved. Null when none does. An empty password is no new password. */
export function accountChanges(saved: PersonForm, now: PersonForm, isNew: boolean): Record<string, string | number> | null {
  const changes: Record<string, string | number> = {};
  for (const field of ['Username', 'DisplayName', 'Email'] as const) if (isNew || now[field].trim() !== saved[field]) changes[field] = now[field].trim();
  if (now.Password) changes['Password'] = now.Password;
  if (!isNew && now.IsActive !== saved.IsActive) changes['IsActive'] = now.IsActive ? 1 : 0;
  return Object.keys(changes).length ? changes : null;
}
export const isChanged = (saved: PersonForm, now: PersonForm): boolean =>
  accountChanges(saved, now, false) !== null || !sameSet(saved.Roles, now.Roles) || !sameSet(saved.Warehouses, now.Warehouses) || !sameRights(saved.Rights, now.Rights);
