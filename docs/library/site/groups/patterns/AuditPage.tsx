/** @jsxImportSource react */
/* oxlint-disable react/no-unstable-nested-components -- the cells of a table are functions that return a part of a row, not components */
import { matches } from '@lozema/core';
import { Badge, Button, DateRangePicker, EmptyState, Field, FilterBar, PageHeader, Select, showToast, SidePanel, ValueChange, type DateRange, type Tone, type ValueChangeProps } from '@lozema/react';
import { KeyValueList } from '@lozema/react/content';
import { SimpleTable } from '@lozema/react/simple-table';
import { useState } from 'react';
import { Moment, PageState, type PatternProps } from './PageState';
import { allPeople } from './people';
import { useNumber, type Both, type Words } from './words';

type Action = 'added' | 'changed' | 'deleted';
const actions: Record<Action, { name: Both; tone: Tone }> = {
  added: { name: ['إضافة', 'Added'], tone: 'success' },
  changed: { name: ['تعديل', 'Changed'], tone: 'info' },
  deleted: { name: ['حذف', 'Deleted'], tone: 'danger' },
};
interface Entry { id: string; time: string; person: string; action: Action; record: Both; changes: readonly { field: Both; change: ValueChangeProps }[] }
/* The server never sends the value of a secret field, only that it has changed. */
const entries: readonly Entry[] = [
  { id: '904', time: '2026-12-22T11:42:00Z', person: 'omar', action: 'changed', record: ['المنتج LZ-10760', 'Product LZ-10760'], changes: [{ field: ['السعر', 'Price'], change: { before: 1250, after: 1190, type: 'number' } }, { field: ['المخزون', 'Stock'], change: { before: 12, after: 9, type: 'number' } }] },
  { id: '903', time: '2026-12-22T09:15:00Z', person: 'mona', action: 'changed', record: ['إعدادات البريد', 'Mail settings'], changes: [{ field: ['مفتاح الخدمة', 'Key of the service'], change: { before: '', after: '', type: 'secret' } }] },
  { id: '902', time: '2026-12-21T16:30:00Z', person: 'mona', action: 'added', record: ['المستخدم هدى يوسف', 'User Huda Youssef'], changes: [{ field: ['البريد', 'Mail'], change: { after: 'huda@example.com', type: 'code' } }] },
  { id: '901', time: '2026-12-20T08:05:00Z', person: 'omar', action: 'deleted', record: ['الطلب 10702', 'Order 10702'], changes: [{ field: ['العميل', 'Customer'], change: { before: 'Blue Office LLC', after: null } }] },
];
const nameOf = (t: Words, id: string) => {
  const { name } = allPeople.find(person => person.id === id)!;
  return t(...name);
};

/** Entries can be read and exported. There is no way to change one. */
export function AuditPage({ t, state = 'ready' }: PatternProps) {
  const number = useNumber();
  const [words, setWords] = useState('');
  const [person, setPerson] = useState<string | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [days, setDays] = useState<DateRange>({ from: null, to: null });
  const [open, setOpen] = useState<Entry | null>(null);
  const shown = entries.filter(entry => matches(words, t(...entry.record)) && (!person || entry.person === person) && (!action || entry.action === action) && (!days.from || entry.time.slice(0, 10) >= days.from) && (!days.to || entry.time.slice(0, 10) <= days.to));
  const clear = () => { setWords(''); setPerson(null); setAction(null); setDays({ from: null, to: null }); };
  const count = [person, action, days.from ?? days.to].filter(Boolean).length;
  return (
    <>
      <PageHeader title={t('سجل التدقيق', 'Audit log')} actions={state === 'ready' ? <Button icon="download" onClick={() => showToast(t('يُجهَّز ملف بالنتائج المعروضة', 'A file with the entries shown is being made'))}>{t('تصدير', 'Export')}</Button> : undefined} />
      <PageState t={t} state={state} empty={<EmptyState kind="noData" title={t('لم يتغير شيء بعد', 'Nothing has changed yet')} />}>
        <div className="pattern">
          <FilterBar search={words} onSearch={setWords} placeholder={t('السجل', 'Record')} count={count} onClear={clear} result={`${t('عدد التغييرات:', 'Changes:')} ${number(shown.length)}`}>
            <Field label={t('الشخص', 'Person')}><Select value={person} onChange={setPerson} placeholder={t('الكل', 'Everybody')} items={['mona', 'omar'].map(value => ({ value, text: nameOf(t, value) }))} /></Field>
            <Field label={t('الإجراء', 'Action')}><Select value={action} onChange={setAction} placeholder={t('كل الإجراءات', 'Every action')} items={(Object.keys(actions) as Action[]).map(value => ({ value, text: t(...actions[value].name) }))} /></Field>
            <Field label={t('الفترة', 'Period')} group><DateRangePicker value={days} onChange={setDays} /></Field>
          </FilterBar>
          {shown.length ? (
            <SimpleTable label={t('التغييرات', 'Changes')} rows={shown} rowId={({ id }) => id} rowName={({ record }) => t(...record)} columns={[
              { id: 'record', title: t('السجل', 'Record'), cell: entry => <button type="button" className="pattern-open" aria-haspopup="dialog" onClick={() => setOpen(entry)}><bdi>{t(...entry.record)}</bdi></button> },
              { id: 'action', title: t('الإجراء', 'Action'), cell: entry => <Badge tone={actions[entry.action].tone}>{t(...actions[entry.action].name)}</Badge> },
              { id: 'person', title: t('الشخص', 'Person'), cell: entry => <bdi>{nameOf(t, entry.person)}</bdi> },
              { id: 'time', title: t('الوقت', 'Time'), cell: entry => <Moment value={entry.time} /> },
            ]} />
          ) : <EmptyState kind="noResults" action={<Button onClick={clear}>{t('مسح المرشحات', 'Clear filters')}</Button>} />}
        </div>
      </PageState>
      <SidePanel open={open !== null} title={open ? t(...open.record) : ''} onClose={() => setOpen(null)}>
        {open ? (
          <div className="pattern">
            <KeyValueList items={[{ label: t('الشخص', 'Person'), value: nameOf(t, open.person) }, { label: t('الوقت', 'Time'), value: <Moment value={open.time} /> }, { label: t('الإجراء', 'Action'), value: t(...actions[open.action].name) }, { label: t('رقم القيد', 'Entry'), value: open.id, ltr: true }]} />
            <h3>{t('القيم التي تغيرت', 'Changed values')}</h3>
            <KeyValueList items={open.changes.map(({ field, change }) => ({ label: t(...field), value: <ValueChange {...change} /> }))} />
          </div>
        ) : null}
      </SidePanel>
    </>
  );
}
