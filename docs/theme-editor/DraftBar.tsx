/** @jsxImportSource react */
import { Button, Callout, CloseButton, ConfirmDialog, Dialog, Field, Select, TextInput } from '@lozema/react';
import { useRef, useState } from 'react';
import { freeName, freshDraft, type Act, type Desk } from './drafts';
import type { Words } from './rows';
import { isTitle, readTheme, type Draft, type FileProblem } from './theme';

const newKey = () => crypto.randomUUID();
const LISTED = 8;

/** Why a file was refused, in words. */
const reason = (t: Words, problem: FileProblem): string => {
  switch (problem.is) {
    case 'size': return t('الملف أكبر من المسموح.', 'The file is too large.');
    case 'json': return t('الملف ليس JSON صالحًا.', 'The file is not valid JSON.');
    case 'schema': return t('إصدار الملف غير معروف. يقرأ المحرر الإصدار 1.', 'The version of the file is not known. The editor reads version 1.');
    case 'name': return t('اسم المظهر في الشيفرة غير صالح.', 'The name of the theme in the code is not valid.');
    case 'taken': return t('اسم المظهر محجوز لمظهر من لوزيما.', 'The name belongs to a theme of Lozema.');
    case 'title': return t('عنوان المظهر غير موجود أو غير صالح.', 'The title of the theme is missing or not valid.');
    case 'base': return t('المظهر الذي بُني عليه الملف غير معروف.', 'The theme that the file is based on is not known.');
    case 'changes': return t('قائمة القيم غير موجودة.', 'The list of values is missing.');
    case 'field': return t(`جزء غير معروف: ${problem.at}`, `A part that is not known: ${problem.at}`);
    case 'token': return t(`قيمة باسم غير معروف: ${problem.at}`, `A value with a name that is not known: ${problem.at}`);
    case 'value': return t(`قيمة غير صالحة أو غير آمنة: ${problem.at}`, `A value that is not valid or not safe: ${problem.at}`);
  }
};

/** Which draft is open, and what can be done with drafts as a whole. */
export function DraftBar({ t, desk, draft, send, colors }: { t: Words; desk: Desk; draft: Draft; send: (step: Act) => void; colors: ReadonlySet<string> }) {
  const [asked, setAsked] = useState<'rename' | 'delete' | null>(null);
  const [title, setTitle] = useState('');
  const [problems, setProblems] = useState<readonly FileProblem[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const steps = desk.steps[draft.key];
  const titles = desk.drafts.map(one => one.title);
  const ids = desk.drafts.map(one => one.id);
  const add = (made: Omit<Draft, 'key'>) => send({ do: 'add', draft: { ...made, key: newKey(), title: freeName(made.title, titles), id: freeName(made.id, ids) } });
  const take = async (file: File | undefined) => {
    if (!file) return;
    const read = file.size > 1_000_000 ? [{ is: 'size' } as const] : readTheme(await file.text(), colors);
    if (Array.isArray(read)) return setProblems(read);
    setProblems([]);
    add(read);
  };
  const isGood = isTitle(title) && (title === draft.title || !titles.includes(title));
  return (
    <section className="te-drafts" aria-label={t('المسودات', 'Drafts')}>
      <Field label={t('المسودة', 'Draft')}>
        <Select items={desk.drafts.map(one => ({ value: one.key, text: one.title }))} value={draft.key} onChange={key => { if (key) send({ do: 'open', key }); }} />
      </Field>
      <div className="te-actions">
        <Button onClick={() => send({ do: 'back' })} disabled={!steps?.back.length}>{t('تراجع', 'Undo')}</Button>
        <Button onClick={() => send({ do: 'forward' })} disabled={!steps?.forward.length}>{t('إعادة', 'Redo')}</Button>
        <Button icon="plus" onClick={() => add(freshDraft(t('مظهري', 'My theme'), ''))}>{t('مسودة جديدة', 'New draft')}</Button>
        <Button icon="copy" onClick={() => add(draft)}>{t('تكرار', 'Duplicate')}</Button>
        <Button icon="edit" onClick={() => { setTitle(draft.title); setAsked('rename'); }}>{t('تغيير الاسم', 'Rename')}</Button>
        <Button icon="trash" onClick={() => setAsked('delete')}>{t('حذف', 'Delete')}</Button>
        <Button icon="upload" onClick={() => picker.current?.click()}>{t('استيراد JSON', 'Import JSON')}</Button>
        <input ref={picker} type="file" accept=".json,application/json" hidden aria-label={t('ملف المظهر', 'Theme file')} onChange={event => { void take(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      <output className="te-problems">
        {problems.length ? (
          <Callout tone="danger" title={t('لم يُستورد الملف.', 'The file was not imported.')}>
            <ul>{problems.slice(0, LISTED).map(problem => <li key={JSON.stringify(problem)}>{reason(t, problem)}</li>)}</ul>
            {problems.length > LISTED ? <p>{t(`ومشكلات أخرى: ${problems.length - LISTED}`, `More problems: ${problems.length - LISTED}`)}</p> : null}
          </Callout>
        ) : null}
      </output>
      <Dialog open={asked === 'rename'} title={t('تغيير اسم المسودة', 'Rename the draft')} size="sm" onClose={() => setAsked(null)}
        onSubmit={() => { if (!isGood) return; send({ do: 'change', to: { ...draft, title: title.trim() }, what: '', at: Date.now() }); setAsked(null); }}
        footer={<><Button type="submit" variant="main" disabled={!isGood}>{t('حفظ', 'Save')}</Button><CloseButton /></>}>
        <Field label={t('اسم المسودة', 'Name of the draft')} error={isGood ? undefined : t('اكتب اسمًا لا تحمله مسودة أخرى، حتى 60 حرفًا.', 'Write a name that no other draft has, with up to 60 letters.')}><TextInput value={title} onChange={setTitle} /></Field>
      </Dialog>
      <ConfirmDialog open={asked === 'delete'} danger title={t(`حذف المسودة «${draft.title}»؟`, `Delete the draft “${draft.title}”?`)} confirmText={t('حذف', 'Delete')} onCancel={() => setAsked(null)}
        onConfirm={() => { if (desk.drafts.length === 1) send({ do: 'add', draft: freshDraft(t('مظهري', 'My theme'), newKey()) }); send({ do: 'remove', key: draft.key }); setAsked(null); }}>
        {t('تُحذف كل تعديلاتها من هذا المتصفح ولا يمكن استرجاعها. نزّل ملف JSON أولًا إن أردت الاحتفاظ بها.', 'All its changes are removed from this browser and cannot be brought back. Download the JSON file first if you want to keep them.')}
      </ConfirmDialog>
    </section>
  );
}
