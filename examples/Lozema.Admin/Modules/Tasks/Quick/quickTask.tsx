/** @jsxImportSource react */
import { Button, Checkbox, CloseButton, Combobox, DatePicker, Dialog, ErrorSummary, Field, Select, showToast, TextInput, Toasts, type FormError } from '@lozema/react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { NewTask } from '../client.ts';
import { inPage } from '../../Shared/page.tsx';

/* It opens on every page, also where nothing of the framework is, so it asks the server by itself and has its words from there. Of page.tsx it may use only what needs nothing of the framework. */
interface Asked {
  services: URL;
  pages: URL;
  token: () => string;
  from: NewTask;
}
interface Form {
  Me: number;
  Words: Record<string, string>;
  Priorities: Record<string, string>;
  Visibilities: Record<string, string>;
  Projects: { ProjectId: number; Code: string; Name: string }[];
  People: { UserId: number; Name: string }[];
}
interface Answer { Error?: { Message?: string; Arguments?: string } }

class Refused extends Error {
  readonly field: string | undefined;
  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

async function post<Response>({ services, token }: Asked, service: string, request: object): Promise<Response> {
  const answer = await fetch(new URL(service, services), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': token(), 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify(request) });
  const content = (await answer.json().catch(() => ({}))) as Response & Answer;
  if (!answer.ok || content.Error) throw new Refused(content.Error?.Message ?? '', content.Error?.Arguments);
  return content;
}

/** Fields of the form that the server can name in a refusal. */
const FIELDS = ['Title', 'DueDate', 'Priority', 'ProjectId', 'AssigneeId', 'Visibility'];

function QuickTask({ asked, form, onGone }: { asked: Asked; form: Form; onGone: () => void }) {
  const { from } = asked;
  const { Words: words } = form;
  const start = { title: from.Title ?? '', due: from.DueDate ?? null, priority: 'none', project: from.ProjectId ? String(from.ProjectId) : null, person: from.AssigneeId ? String(from.AssigneeId) : null, sees: '' };
  const [values, setValues] = useState(start);
  const [hasMore, setMore] = useState(Boolean(from.ProjectId && form.Projects.some(one => one.ProjectId === from.ProjectId)));
  const [isAnother, setAnother] = useState(false);
  const [isBadDate, setBadDate] = useState(false);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const [isOpen, setOpen] = useState(true);
  /* The same for every try to add this one task, so that a lost answer does not make two. */
  const request = useRef(crypto.randomUUID());
  const isDirty = (Object.keys(start) as (keyof typeof start)[]).some(name => values[name] !== start[name]);
  const change = (part: Partial<typeof start>) => { setValues(now => ({ ...now, ...part })); request.current = crypto.randomUUID(); };
  const errorOf = (field: string) => errors.find(error => error.fieldId === `new-task-${field}`)?.message;
  const fail = (found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); };
  const close = () => { setOpen(false); onGone(); };

  const save = async () => {
    if (isBusy) return;
    const title = values.title.trim();
    if (!title || isBadDate) return fail([...(title ? [] : [{ fieldId: 'new-task-Title', message: words['Needed']! }]), ...(isBadDate ? [{ fieldId: 'new-task-DueDate', message: words['BadDate']! }] : [])]);
    setBusy(true);
    try {
      const { Records, Title: _, ...fixed } = from;
      const { TaskId } = await post<{ TaskId: number }>(asked, 'Tasks/Task/Create', {
        RequestId: request.current,
        Records,
        Entity: {
          ...fixed, Title: title, Priority: values.priority, DueDate: values.due ?? undefined, ProjectId: values.project ? Number(values.project) : undefined,
          AssigneeId: values.person ? Number(values.person) : undefined, Visibility: values.sees || undefined,
          /* They belong to the project that the page gave. */
          ...(values.project === start.project ? {} : { SectionId: undefined, MilestoneId: undefined, StatusId: undefined }),
        },
      });
      showToast(words['Added']!.replace('{0}', String(TaskId)), { action: { text: words['Open']!, run: () => location.assign(new URL(`tasks/${TaskId}`, asked.pages)) } });
      document.dispatchEvent(new CustomEvent('tasks:created', { detail: { TaskId } }));
      if (!isAnother) return close();
      setErrors([]);
      change({ title: '' });
      document.getElementById('new-task-Title')?.focus();
    } catch (error) {
      const field = error instanceof Refused && FIELDS.find(one => one === error.field);
      if (field && !['Title', 'DueDate', 'Priority'].includes(field)) setMore(true);
      fail([{ message: (error instanceof Refused && error.message) || words['NotSent']!, fieldId: field ? `new-task-${field}` : undefined }]);
    }
    setBusy(false);
  };

  return (
    <Dialog open={isOpen} title={words['Title']!} dirty={isDirty} onClose={close} onSubmit={save} footer={<>
      <Button variant="quiet" aria-expanded={hasMore} onClick={() => setMore(!hasMore)}>{words[hasMore ? 'Less' : 'More']}</Button>
      <CloseButton />
      <Button variant="main" type="submit" busy={isBusy}>{words['Add']}</Button>
    </>}>
      <div className="lz-section-body">
        <ErrorSummary errors={errors} attempt={attempt} />
        <Field id="new-task-Title" label={words['What']} required error={errorOf('Title')} className="lz-wide"><TextInput maxLength={300} dir="auto" autoComplete="off" value={values.title} onChange={title => change({ title })} /></Field>
        <Field id="new-task-DueDate" label={words['Due']} error={errorOf('DueDate')}><DatePicker value={values.due} onChange={(due, problem) => { change({ due }); setBadDate(problem !== null); }} /></Field>
        <Field id="new-task-Priority" label={words['Priority']} error={errorOf('Priority')}><Select required items={Object.entries(form.Priorities).map(([value, text]) => ({ value, text }))} value={values.priority} onChange={value => change({ priority: value ?? 'none' })} /></Field>
        {hasMore ? <>
          <Field id="new-task-ProjectId" label={words['Project']} error={errorOf('ProjectId')}><Combobox clearable placeholder={words['NoProject']} items={form.Projects.map(one => ({ value: String(one.ProjectId), text: one.Name, detail: one.Code }))} value={values.project} onChange={project => change({ project })} /></Field>
          {form.People.length ? <Field id="new-task-AssigneeId" label={words['Assignee']} error={errorOf('AssigneeId')}><Combobox clearable items={form.People.map(one => ({ value: String(one.UserId), text: one.Name }))} value={values.person} onChange={person => change({ person })} /></Field> : null}
          <Field id="new-task-Visibility" label={words['Sees']} hint={words['SeesHint']} error={errorOf('Visibility')}><Select placeholder={words['ByRule']} items={Object.entries(form.Visibilities).map(([value, text]) => ({ value, text }))} value={values.sees || null} onChange={sees => change({ sees: sees ?? '' })} /></Field>
        </> : null}
        <div className="lz-wide"><Checkbox label={words['Another']} checked={isAnother} onChange={setAnother} /></div>
      </div>
    </Dialog>
  );
}

let isThere = false;

/** Opens the form over the page. Nothing on the page is lost, whatever the person does. */
export async function openQuickTask(asked: Asked): Promise<void> {
  if (isThere) return;
  isThere = true;
  const back = document.activeElement;
  let form: Form;
  try {
    form = await post<Form>(asked, 'Tasks/Quick/Form', {});
  } catch (error) {
    isThere = false;
    throw error;
  }
  const place = document.body.appendChild(document.createElement('div'));
  const root = createRoot(place);
  /* A page with messages of its own shows this one there. On the others the place stays, because the message outlives the form. */
  const hasToasts = Boolean(document.querySelector('.lz-toasts'));
  const draw = (isOpen: boolean) => root.render(inPage(<>{isOpen ? <QuickTask asked={asked} form={form} onGone={onGone} /> : null}{hasToasts ? null : <Toasts />}</>));
  const onGone = () => {
    isThere = false;
    if (hasToasts) {
      root.unmount();
      place.remove();
    } else flushSync(() => draw(false));
    if (back instanceof HTMLElement && back.isConnected) back.focus();
  };
  draw(true);
}
