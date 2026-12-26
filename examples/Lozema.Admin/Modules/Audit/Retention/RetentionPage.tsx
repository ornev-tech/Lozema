/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Badge, Button, Callout, DatePicker, Dialog, ErrorSummary, Field, FormSection, Select, showToast, SidePanel, Skeleton, TextArea, TextInput, Toasts, type FormError } from '@lozema/react';
import { stringFormat, type ListResponse } from '@serenity-is/corelib';
import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ask, inPage, momentText, pageData, reader, Refusal, say, zone } from '../../Shared/page.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';
import { NEW_HOLD, scopeOf, toRequest, type Hold, type HoldForm, type Retention } from './holds.ts';

const { Types: types, Choices: choices } = pageData<{ Types: Record<string, string>; Choices: number[] }>();
const text = (key: string, ...values: string[]) => stringFormat(say(`Site.Retention.${key}`), ...values);
const title = (field: string) => say(`Db.Audit.AuditHold.${field}`);
const number = (value: number) => formatNumber(value, reader);
const yearsText = (years: number) => (years === 1 ? text('OneYear') : years === 2 ? text('TwoYears') : text('Years', number(years)));
const LONGEST = 500;

interface Person { UserId: number; Username: string }
/** Sends a change and shows the state that the server answers with. It fails with a `Refusal`. */
type Change = (service: string, request: object, done: string) => Promise<void>;

function Period({ state, change }: { state: Retention; change: Change }) {
  const [years, setYears] = useState(state.Years);
  const [problem, setProblem] = useState<string>();
  const [isBusy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setProblem(undefined);
    await change('SetYears', { Years: years }, 'Saved').catch((error: Error) => setProblem(error.message));
    setBusy(false);
  };
  return (
    <FormSection title={text('Period')} description={text('PeriodHelp')}>
      <Field label={text('Period')} error={problem}><Select required items={choices.map(choice => ({ value: String(choice), text: yearsText(choice) }))} value={String(years)} onChange={value => setYears(Number(value))} /></Field>
      <div className="lz-wide"><Button variant="main" busy={isBusy} disabled={years === state.Years} onClick={save}>{text('Save')}</Button></div>
    </FormSection>
  );
}

function Stored({ state }: { state: Retention }) {
  const facts: [string, ReactNode][] = [['Recent', number(state.Recent)], ['Archived', number(state.Archived)], ['Oldest', state.Oldest ? momentText(state.Oldest) : '—'], ['Ended', number(state.Ended)], ['Held', number(state.Held)]];
  return (
    <FormSection title={text('Stored')}>
      <dl className="host-facts lz-wide">{facts.map(([key, value]) => <div key={key}><dt>{text(key)}</dt><dd className="lz-num lz-ltr">{value}</dd></div>)}</dl>
    </FormSection>
  );
}

function PlacePanel({ people, change, onClose }: { people: readonly Person[]; change: Change; onClose: () => void }) {
  const [form, setForm] = useState(NEW_HOLD);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const set = (part: Partial<HoldForm>) => setForm(now => ({ ...now, ...part }));
  const errorOf = (field: string) => errors.find(error => error.fieldId === `hold-${field}`)?.message;
  const fail = (message: string, field?: string) => { setErrors([{ message, ...(field ? { fieldId: `hold-${field}` } : {}) }]); setAttempt(count => count + 1); setBusy(false); };
  const save = async () => {
    if (!form.reason.trim()) return fail(text('ReasonNeeded'), 'Reason');
    if (form.record.trim() && !form.type) return fail(text('RecordNeedsType'), 'RecordType');
    setBusy(true);
    try {
      await change('PlaceHold', toRequest(form, zone), 'Placed');
      onClose();
    } catch (error) {
      fail((error as Error).message, error instanceof Refusal && ['Reason', 'RecordId', 'ToTime'].includes(error.field ?? '') ? error.field : undefined);
    }
  };
  return (
    <SidePanel open title={text('Place')} dirty={JSON.stringify(form) !== JSON.stringify(NEW_HOLD)} onClose={onClose}
      footer={<Button variant="main" busy={isBusy} onClick={save}>{text('PlaceNow')}</Button>}>
      <div className="host-fields">
        <ErrorSummary errors={errors} attempt={attempt} />
        <Field id="hold-Reason" label={text('Reason')} required error={errorOf('Reason')}><TextArea maxLength={LONGEST} value={form.reason} onChange={reason => set({ reason })} /></Field>
        <p>{text('ScopeHelp')}</p>
        <Field id="hold-RecordType" label={title('RecordType')} error={errorOf('RecordType')}><Select items={Object.entries(types).map(([value, name]) => ({ value, text: name }))} value={form.type} placeholder={text('AnyType')} onChange={type => set({ type })} /></Field>
        <Field id="hold-RecordId" label={title('RecordId')} error={errorOf('RecordId')}><TextInput dir="ltr" maxLength={50} value={form.record} onChange={record => set({ record })} /></Field>
        <Field id="hold-UserId" label={title('UserId')} hint={text('PersonHint')}><Select items={people.map(person => ({ value: String(person.UserId), text: person.Username }))} value={form.person} placeholder={text('AnyPerson')} onChange={person => set({ person })} /></Field>
        <Field id="hold-FromTime" label={say('Site.Audit.From')}><DatePicker value={form.from} max={form.to ?? undefined} onChange={(from, problem) => { if (!problem) set({ from }); }} /></Field>
        <Field id="hold-ToTime" label={say('Site.Audit.To')} error={errorOf('ToTime')}><DatePicker value={form.to} min={form.from ?? undefined} onChange={(to, problem) => { if (!problem) set({ to }); }} /></Field>
      </div>
    </SidePanel>
  );
}

function ReleaseDialog({ hold, change, onClose }: { hold: Hold; change: Change; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string>();
  const [isBusy, setBusy] = useState(false);
  const release = async () => {
    if (!reason.trim()) return setProblem(text('ReasonNeeded'));
    setBusy(true);
    try {
      await change('ReleaseHold', { Id: hold.Id, Reason: reason }, 'ReleaseDone');
      onClose();
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open title={text('Release')} dirty={reason !== ''} onClose={onClose} onSubmit={release}
      footer={<><Button variant="main" type="submit" busy={isBusy}>{text('Release')}</Button><Button onClick={onClose}>{text('Cancel')}</Button></>}>
      <p><strong><bdi>{hold.Reason}</bdi></strong></p>
      <p>{text('ReleaseHelp')}</p>
      <Field label={text('Reason')} required error={problem}><TextArea maxLength={LONGEST} value={reason} onChange={setReason} /></Field>
    </Dialog>
  );
}

function Holds({ holds, people, change }: { holds: readonly Hold[]; people: readonly Person[]; change: Change }) {
  const [isPlacing, setPlacing] = useState(false);
  const [releasing, setReleasing] = useState<Hold | null>(null);
  return (
    <FormSection title={text('Holds')} description={text('HoldsHelp')} actions={<Button icon="plus" onClick={() => setPlacing(true)}>{text('Place')}</Button>}>
      {holds.length ? (
        <ul className="host-history lz-wide">
          {holds.map(hold => (
            <li key={hold.Id}>
              <p><Badge tone={hold.ReleasedDate ? 'neutral' : 'info'}>{text(hold.ReleasedDate ? 'Released' : 'InForce')}</Badge> <strong><bdi>{hold.Reason}</bdi></strong></p>
              <p>{scopeOf(hold, types, (key, value) => text(key, value ?? ''), reader, zone).map((part, i) => <span key={part}>{i ? ' · ' : ''}<bdi>{part}</bdi></span>)}</p>
              <p className="host-field">{text('PlacedBy', hold.PlacedBy ?? say('Site.Audit.Server'), momentText(hold.PlacedDate))}</p>
              {hold.ReleasedDate ? <p className="host-field">{text('ReleasedBy', hold.ReleasedBy ?? say('Site.Audit.Server'), momentText(hold.ReleasedDate))}: <bdi>{hold.ReleaseReason}</bdi></p> : <Button size="sm" onClick={() => setReleasing(hold)}>{text('Release')}</Button>}
            </li>
          ))}
        </ul>
      ) : <p className="lz-wide">{text('NoHolds')}</p>}
      {isPlacing ? <PlacePanel people={people} change={change} onClose={() => setPlacing(false)} /> : null}
      {releasing ? <ReleaseDialog hold={releasing} change={change} onClose={() => setReleasing(null)} /> : null}
    </FormSection>
  );
}

function RetentionView() {
  const [state, setState] = useState<Retention | null>(null);
  const [people, setPeople] = useState<readonly Person[]>([]);
  const [problem, setProblem] = useState<string>();
  const { withPassword, dialog } = usePasswordAgain();
  useEffect(() => {
    Promise.all([ask<Retention>('Audit/Retention/Read', {}), ask<ListResponse<Person>>('Audit/AuditEntry/People', {})])
      .then(([now, { Entities }]) => { setState(now); setPeople(Entities ?? []); }, (error: Error) => setProblem(error.message));
  }, []);
  const change: Change = async (service, request, done) => {
    setState(await withPassword(() => ask<Retention>(`Audit/Retention/${service}`, request)));
    showToast(text(done));
  };
  if (problem) return <Callout tone="danger" title={problem} announce />;
  if (!state) return <Skeleton />;
  return (
    <>
      <Period state={state} change={change} />
      <Stored state={state} />
      <Holds holds={state.Holds} people={people} change={change} />
      {dialog}
    </>
  );
}

createRoot(document.getElementById('retention')!).render(inPage(<><RetentionView /><Toasts /></>));
