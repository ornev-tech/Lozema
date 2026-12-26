/** @jsxImportSource react */
import { arrowStep, isRtl, matches } from '@lozema/core';
import { announce, Badge, Button, EmptyState, Field, Icon, PageHeader, SaveBar, Select, showToast, TextInput, type Tone } from '@lozema/react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { PageState, type PatternProps } from './PageState';
import { roles, type RoleId } from './people';
import { useNumber, wait, type Both, type Words } from './words';

type Grant = 'inherited' | 'granted' | 'denied';
interface Right { key: string; name: Both }
const groups: readonly { id: string; name: Both; rights: readonly Right[] }[] = [
  { id: 'orders', name: ['الطلبات', 'Orders'], rights: [{ key: 'Orders:Read', name: ['عرض الطلبات', 'See orders'] }, { key: 'Orders:Modify', name: ['تعديل الطلبات', 'Change orders'] }, { key: 'Orders:Refund', name: ['رد المبالغ', 'Refund money'] }] },
  { id: 'products', name: ['المنتجات', 'Products'], rights: [{ key: 'Products:Read', name: ['عرض المنتجات', 'See products'] }, { key: 'Products:Modify', name: ['تعديل المنتجات', 'Change products'] }] },
  { id: 'administration', name: ['الإدارة', 'Administration'], rights: [{ key: 'Administration:Users', name: ['إدارة المستخدمين', 'Manage users'] }, { key: 'Administration:Audit', name: ['عرض سجل التدقيق', 'See the audit log'] }] },
];
/* What every signed-in person may do. A role takes it over unless it says something else. */
const basic = new Set(['Orders:Read', 'Products:Read']);
/* The person on this page has no right to refund money, so they cannot give it to anybody. */
const missing = new Set(['Orders:Refund']);
const next: Record<Grant, Grant> = { inherited: 'granted', granted: 'denied', denied: 'inherited' };
const wordsOf = (t: Words, key: string, grant: Grant): { text: string; tone: Tone } => ({
  inherited: { text: basic.has(key) ? t('موروث: مسموح', 'Inherited: allowed') : t('موروث: غير مسموح', 'Inherited: not allowed'), tone: 'neutral' as const },
  granted: { text: t('مسموح', 'Allowed'), tone: 'success' as const },
  denied: { text: t('ممنوع', 'Denied'), tone: 'danger' as const },
})[grant];

export function RolesPage({ t, state = 'ready' }: PatternProps) {
  const number = useNumber();
  const [role, setRole] = useState<RoleId>('sales');
  const [saved, setSaved] = useState<Record<string, Record<string, Grant>>>({ sales: { 'Orders:Modify': 'granted', 'Products:Modify': 'denied' }, stock: { 'Products:Modify': 'granted' }, audit: { 'Administration:Audit': 'granted' } });
  const [grants, setGrants] = useState(saved['sales']!);
  const [words, setWords] = useState('');
  const [closed, setClosed] = useState<readonly string[]>([]);
  const [active, setActive] = useState('orders');
  const [isSaving, setSaving] = useState(false);
  const table = useRef<HTMLTableElement>(null);
  const grantOf = (all: Record<string, Grant>, key: string): Grant => all[key] ?? 'inherited';
  const isDirty = groups.some(({ rights }) => rights.some(({ key }) => grantOf(grants, key) !== grantOf(saved[role] ?? {}, key)));

  const found = groups.map(group => ({ ...group, rights: group.rights.filter(({ key, name }) => matches(words, key, t(...name), t(...group.name))) })).filter(({ rights }) => rights.length);
  const rows = found.flatMap(group => [group.id, ...(closed.includes(group.id) ? [] : group.rights.map(({ key }) => key))]);
  const place = rows.includes(active) ? active : rows[0];
  const goTo = (id: string | undefined) => {
    if (!id) return;
    setActive(id);
    table.current?.querySelector<HTMLElement>(`[data-row="${id}"]`)?.focus();
  };
  const toggle = (id: string, isOpen: boolean) => setClosed(isOpen ? closed.filter(one => one !== id) : [...closed, id]);
  const change = ({ key, name }: Right) => {
    if (missing.has(key)) return announce(t('لا يمكنك منح صلاحية لا تملكها', 'You cannot give a right that you do not have'));
    const grant = next[grantOf(grants, key)];
    setGrants({ ...grants, [key]: grant });
    announce(`${t(...name)}: ${wordsOf(t, key, grant).text}`);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, group: string, right?: Right) => {
    if (event.target !== event.currentTarget) return;
    const at = rows.indexOf(right?.key ?? group);
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const isOpen = !closed.includes(group);
    if (event.key === 'ArrowDown') goTo(rows[at + 1]);
    else if (event.key === 'ArrowUp') goTo(rows[at - 1]);
    else if (event.key === 'Home') goTo(rows[0]);
    else if (event.key === 'End') goTo(rows.at(-1));
    else if (step > 0 && !right) { if (isOpen) goTo(rows[at + 1]); else toggle(group, true); }
    else if (step < 0) { if (right) goTo(group); else toggle(group, false); }
    else if (event.key === ' ' || event.key === 'Enter') { if (right) change(right); else toggle(group, !isOpen); }
    else return;
    event.preventDefault();
  };
  const save = async () => {
    setSaving(true);
    await wait();
    setSaving(false);
    setSaved({ ...saved, [role]: grants });
    showToast(t('حُفظت الصلاحيات، وتعمل من الطلب التالي لكل شخص', 'The rights are saved and count from the next request of each person'));
  };
  return (
    <>
      <PageHeader title={t('الأدوار والصلاحيات', 'Roles and rights')} />
      <PageState t={t} state={state} empty={<EmptyState kind="noData" title={t('لا أدوار بعد', 'No roles yet')} />}>
        <div className="pattern">
          <div className="pattern-fields">
            <Field label={t('الدور', 'Role')} hint={isDirty ? t('احفظ التغييرات أو تجاهلها قبل اختيار دور آخر', 'Save or discard the changes before you choose another role') : undefined}>
              <Select disabled={isDirty} value={role} onChange={id => { if (id) { setRole(id); setGrants(saved[id] ?? {}); } }} items={(['sales', 'stock', 'audit'] as const).map(value => ({ value, text: t(...roles[value]) }))} />
            </Field>
            <Field label={t('البحث في الصلاحيات', 'Search the rights')}><TextInput type="search" start={<Icon name="search" />} value={words} onChange={setWords} /></Field>
          </div>
          {found.length ? (
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- a tree of rows, as its keys work
            <table ref={table} role="treegrid" className="pattern-rights" aria-label={`${t('صلاحيات الدور', 'Rights of the role')} ${t(...roles[role])}`}>
              <thead><tr><th scope="col">{t('الصلاحية', 'Right')}</th><th scope="col">{t('الحالة', 'State')}</th></tr></thead>
              <tbody>
                {found.flatMap((group, at) => {
                  const isOpen = !closed.includes(group.id);
                  return [
                    <tr key={group.id} data-row={group.id} aria-level={1} aria-expanded={isOpen} aria-posinset={at + 1} aria-setsize={found.length} tabIndex={place === group.id ? 0 : -1} onFocus={() => setActive(group.id)} onKeyDown={event => onKeyDown(event, group.id)} onClick={() => toggle(group.id, !isOpen)}>
                      <td><Icon name={isOpen ? 'down' : 'next'} /> {t(...group.name)}</td><td className="lz-muted">{number(group.rights.length)}</td>
                    </tr>,
                    ...(isOpen ? group.rights.map((right, place2) => {
                      const { text, tone } = wordsOf(t, right.key, grantOf(grants, right.key));
                      return (
                        <tr key={right.key} data-row={right.key} aria-level={2} aria-posinset={place2 + 1} aria-setsize={group.rights.length} tabIndex={place === right.key ? 0 : -1} onFocus={() => setActive(right.key)} onKeyDown={event => onKeyDown(event, group.id, right)}>
                          <td>{t(...right.name)}<br /><code className="lz-muted lz-ltr">{right.key}</code></td>
                          <td>
                            <div className="pattern-row"><Badge tone={tone}>{text}</Badge>{missing.has(right.key) ? <span className="lz-muted">{t('لا تملك هذه الصلاحية، فلا يمكنك منحها', 'You do not have this right, so you cannot give it')}</span> : <Button size="sm" tabIndex={-1} onClick={() => change(right)}>{t('تغيير', 'Change')}</Button>}</div>
                          </td>
                        </tr>
                      );
                    }) : []),
                  ];
                })}
              </tbody>
            </table>
          ) : <EmptyState kind="noResults" />}
          <SaveBar dirty={isDirty} saving={isSaving} onSave={save} onDiscard={() => setGrants(saved[role] ?? {})} />
        </div>
      </PageState>
    </>
  );
}
