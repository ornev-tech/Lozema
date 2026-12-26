/** @jsxImportSource react */
import { Button, Callout, Checkbox, EmptyState, Icon, MenuButton, RowActions, SegmentedControl, showToast, Skeleton, Toasts, announce, useAddress, type MenuEntry } from '@lozema/react';
import type { ServiceResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { PageActions } from '../../Shared/PageActions.tsx';
import { ask, inPage, zone } from '../../Shared/page.tsx';
import { dayItems, priorityItems, TaskDialogs, taskActions, taskMenu, type Asking, type TaskActions } from '../actions.tsx';
import { isOpen, listTasks, may, newTask, onNewTask, page, periodOf, turnedStatus, type Period, type Task, type TaskListRequest } from '../client.ts';
import { OpenTask } from '../openTask.tsx';
import { DueText, Facts, number, PriorityMark, StatusBadge, TaskNumber, text } from '../parts.tsx';
import { moved, sectionsOf } from './sections.ts';

type View = 'Assigned' | 'Created' | 'Delegated' | 'Watching' | 'Reviewing' | 'Blocked' | 'Completed' | 'Favorites' | 'Seen';
const REQUESTS: Record<View, TaskListRequest> = {
  Assigned: { Filter: { Scope: 'assigned', Open: true }, Sort: ['DueDate', 'TaskId DESC'] },
  Created: { Filter: { Scope: 'created', Open: true }, Sort: ['TaskId DESC'] },
  Delegated: { Filter: { Scope: 'delegated', Open: true }, Sort: ['DueDate', 'TaskId DESC'] },
  Watching: { Filter: { Scope: 'watching', Open: true }, Sort: ['DueDate', 'TaskId DESC'] },
  Reviewing: { Filter: { Scope: 'reviewing', Open: true }, Sort: ['DueDate', 'TaskId DESC'] },
  Blocked: { Filter: { Scope: 'assigned' }, EqualityFilter: { State: 'blocked' }, Sort: ['DueDate', 'TaskId DESC'] },
  Completed: { Filter: { Scope: 'assigned' }, EqualityFilter: { State: 'done' }, Sort: ['CompletedDate DESC', 'TaskId DESC'] },
  Favorites: { Filter: { Scope: 'favorites' }, Sort: ['TaskId DESC'] },
  Seen: { Filter: { Scope: 'seen' }, Sort: ['SeenAt DESC', 'TaskId DESC'] },
};
const VIEWS = Object.keys(REQUESTS) as View[];
/** One page of the assigned ones holds what a person can look over. Other views load more on demand. */
const FIRST = 200;
/** Narrows the assigned ones, as the numbers of the overview do: `?due=today`. */
const DUES = { overdue: 'Overdue', today: 'Today', tomorrow: 'Tomorrow', week: 'Week', upcoming: 'Upcoming', none: 'NoDate' } as const;
type Due = keyof typeof DUES;
const isDue = (value: string | null): value is Due => value !== null && Object.hasOwn(DUES, value);
const isView = (value: string | null): value is View => VIEWS.includes(value as View);
type Counts = Partial<Record<View, number>>;

/* Which parts of the list a person has closed is a habit of this browser, not a setting. */
const CLOSED = 'lozema.tasks.closed';
const closedBefore = (): Period[] => { try { return JSON.parse(localStorage.getItem(CLOSED) ?? '[]') as Period[]; } catch { return []; } };

interface RowProps { task: Task; isChosen: boolean; hasPerson: boolean; menu: MenuEntry[]; actions: TaskActions; onChoose: (isOn: boolean) => void; onStep?: ((step: -1 | 1) => void) | undefined }

function Row({ task, isChosen, hasPerson, menu, actions, onChoose, onStep }: RowProps) {
  const isDone = !isOpen(task);
  const canTurn = Boolean(task.MayEdit && turnedStatus(task));
  const onKeyDown = (event: KeyboardEvent) => {
    if (!onStep || !event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    onStep(event.key === 'ArrowUp' ? -1 : 1);
  };
  return (
    <li className="task-row" data-task={task.TaskId} data-done={isDone || undefined}>
      <Checkbox label={<span className="lz-sr">{text('Choose', task.Title)}</span>} checked={isChosen} onChange={onChoose} />
      <button type="button" className="task-turn" aria-pressed={isDone} aria-label={text(isDone ? 'Reopen' : 'Complete', task.Title)} disabled={!canTurn} onClick={() => actions.turn([task])}><Icon name="check" /></button>
      <div className="task-what">
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys belong to the link inside */}
        <span className="task-title" onKeyDown={onKeyDown}><a href={`?task=${task.TaskId}`} aria-keyshortcuts={onStep ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}><bdi>{task.Title}</bdi></a></span>
        <Facts>
          <TaskNumber id={task.TaskId} />
          {task.ProjectName ? <bdi>{task.ProjectName}</bdi> : null}
          {task.ParentTitle ? <bdi>{task.ParentTitle}</bdi> : null}
          {hasPerson && task.AssigneeName ? <bdi>{task.AssigneeName}</bdi> : null}
          {task.Subtasks ? <span><span className="lz-sr">{text('SubtasksOf', number(task.SubtasksDone), number(task.Subtasks))}</span><span aria-hidden="true" className="lz-num" dir="ltr">{number(task.SubtasksDone)}/{number(task.Subtasks)}</span></span> : null}
          {task.Visibility === 'private' ? <span className="task-mark"><Icon name="lock" />{text('Private')}</span> : null}
          {task.IsFavorite ? <span className="task-mark"><Icon name="star" /><span className="lz-sr">{text('IsFavorite')}</span></span> : null}
        </Facts>
      </div>
      <div className="task-state"><DueText task={task} /><PriorityMark priority={task.Priority} /><StatusBadge task={task} /></div>
      <RowActions record={task.Title} items={menu} />
    </li>
  );
}

function BulkBar({ tasks, actions, onAsk, onClear }: { tasks: Task[]; actions: TaskActions; onAsk: (asking: Asking) => void; onClear: () => void }) {
  const open = tasks.filter(isOpen);
  return (
    <section className="task-bulk" aria-label={text('Chosen', number(tasks.length))}>
      <strong>{text('Chosen', number(tasks.length))}</strong>
      <Button size="sm" icon="check" disabled={!open.length} onClick={() => actions.turn(open)}>{text('CompleteAll')}</Button>
      <MenuButton size="sm" label={text('SetPriority')} items={priorityItems(tasks, actions)} />
      <MenuButton size="sm" label={text('SetDue')} items={dayItems(tasks, actions, onAsk)} />
      {may('Assign') ? <Button size="sm" icon="user" onClick={() => onAsk({ what: 'person', tasks })}>{text('Delegate')}</Button> : null}
      {may('Archive') ? <Button size="sm" icon="box" onClick={() => actions.archive(tasks)}>{text('Archive')}</Button> : null}
      <Button size="sm" variant="quiet" onClick={onClear}>{text('ClearChosen')}</Button>
    </section>
  );
}

function MyTasks() {
  const [address, setAddress] = useAddress('view');
  const view: View = isView(address) ? address : 'Assigned';
  const [dueAddress, setDue] = useAddress('due');
  const due = view === 'Assigned' && isDue(dueAddress) ? dueAddress : null;
  const [found, setFound] = useState<{ view: View; due: Due | null; tasks: Task[]; total: number }>();
  const [problem, setProblem] = useState<string>();
  const [counts, setCounts] = useState<Counts>({});
  /* A new object asks again, also for the same. */
  const [asked, setAsked] = useState({ take: FIRST });
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [closed, setClosed] = useState(closedBefore);
  const [asking, setAsking] = useState<Asking>(null);
  const load = useCallback(() => setAsked(now => ({ ...now })), []);
  useEffect(() => {
    /* An answer that comes after the next question is no longer wanted. */
    let isWanted = true;
    Promise.all([listTasks({ ...REQUESTS[view], ...(due ? { Filter: { ...REQUESTS[view].Filter, Due: due } } : {}), Take: asked.take }), ask<ServiceResponse & Counts>('Tasks/Task/Count', { TimeZone: zone })]).then(([{ Entities: tasks = [], TotalCount: total = 0 }, numbers]) => {
      if (!isWanted) return;
      setFound({ view, due, tasks, total });
      setCounts(numbers);
      setChosen(now => new Set(tasks.map(task => task.TaskId).filter(id => now.has(id))));
      setProblem(undefined);
    }, (error: Error) => { if (isWanted) setProblem(error.message || text('NotLoaded')); });
    return () => { isWanted = false; };
  }, [view, due, asked]);
  useEffect(() => onNewTask(load), [load]);
  const actions = useMemo(() => taskActions(load), [load]);

  const mark = async (task: Task, isOn: boolean) => {
    try {
      await ask('Tasks/Mark/Favorite', { TaskId: task.TaskId, On: isOn });
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
    load();
  };
  const step = async (among: readonly Task[], task: Task, by: -1 | 1) => {
    const ids = moved(among, task.TaskId, by);
    if (!ids) return;
    /* At once in the list, so that the keys can go on. */
    setFound(now => now && { ...now, tasks: now.tasks.map(one => (ids.includes(one.TaskId) ? { ...one, MyPlace: ids.indexOf(one.TaskId) + 1 } : one)) });
    announce(text('Moved', task.Title, number(ids.indexOf(task.TaskId) + 1), number(ids.length)));
    try {
      await ask('Tasks/Mark/Arrange', { TaskIds: ids });
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
      load();
    }
  };
  const choose = (tasks: readonly Task[], isOn: boolean) => setChosen(now => { const next = new Set(now); for (const { TaskId } of tasks) if (isOn) next.add(TaskId); else next.delete(TaskId); return next; });
  const toggle = (period: Period) => {
    const next = closed.includes(period) ? closed.filter(one => one !== period) : [...closed, period];
    setClosed(next);
    try { localStorage.setItem(CLOSED, JSON.stringify(next)); } catch { /* The browser keeps nothing. The list works all the same. */ }
  };

  const row = (task: Task, among?: readonly Task[]) => {
    const at = among?.indexOf(task) ?? -1;
    const menu: MenuEntry[] = [
      ...(among && among.length > 1 ? [{ text: text('Up'), icon: 'up' as const, shortcut: 'Alt ↑', disabled: at === 0, onSelect: () => step(among, task, -1) }, { text: text('Down'), icon: 'down' as const, shortcut: 'Alt ↓', disabled: at === among.length - 1, onSelect: () => step(among, task, 1) }] : []),
      { text: text(task.IsFavorite ? 'RemoveFavorite' : 'AddFavorite'), icon: 'star', onSelect: () => mark(task, !task.IsFavorite) },
      ...taskMenu(task, actions, setAsking),
    ];
    return <Row key={task.TaskId} task={task} isChosen={chosen.has(task.TaskId)} hasPerson={task.AssigneeId !== page.Me} menu={menu} actions={actions} onChoose={isOn => choose([task], isOn)} onStep={among && (by => step(among, task, by))} />;
  };

  const tasks = found?.view === view && found.due === due ? found.tasks : undefined;
  const add = may('Create') ? <Button variant="main" icon="plus" onClick={() => newTask(view === 'Assigned' ? { AssigneeId: page.Me } : {})}>{text('New')}</Button> : null;
  const list = () => {
    if (!tasks) return problem ? null : <div aria-busy="true" className="task-loading">{[1, 2, 3, 4, 5].map(one => <Skeleton key={one} />)}</div>;
    if (!tasks.length) return <EmptyState kind="noData" title={text(view === 'Assigned' && !due ? 'NothingAssigned' : 'Nothing')} text={text('NothingText')} action={add} />;
    if (view !== 'Assigned' || due) return <ul className="task-list">{tasks.map(task => row(task))}</ul>;
    return sectionsOf(tasks, one => periodOf(one)).map(({ period, tasks: some }) => {
      const isClosed = closed.includes(period);
      const count = some.filter(task => chosen.has(task.TaskId)).length;
      return (
        <section key={period} className="task-section" data-period={period}>
          <header>
            <Checkbox label={<span className="lz-sr">{text('Choose', text(period))}</span>} checked={count === some.length} mixed={count > 0 && count < some.length} onChange={isOn => choose(some, isOn)} />
            <h2><button type="button" aria-expanded={!isClosed} onClick={() => toggle(period)}><Icon name="down" />{text(period)} <span className="lz-num task-count">{number(some.length)}</span></button></h2>
          </header>
          {isClosed ? null : <ul className="task-list">{some.map(task => row(task, some))}</ul>}
        </section>
      );
    });
  };
  const picked = (tasks ?? []).filter(task => chosen.has(task.TaskId));
  return (
    <>
      <div className="task-tools">
        <div className="host-tabs"><SegmentedControl label={text('Views')} value={view} items={VIEWS.map(value => ({ value, text: text(value), count: counts[value] ? number(counts[value]) : undefined }))} onChange={value => { setAsked({ take: FIRST }); setChosen(new Set()); setDue(null); setAddress(value === 'Assigned' ? null : value); }} /></div>
        <PageActions>{add}</PageActions>
      </div>
      {problem ? <Callout tone="danger" title={text('NotLoaded')} actions={<Button size="sm" onClick={load}>{text('Reload')}</Button>}>{problem}</Callout> : null}
      {due ? <div className="task-narrow"><h2>{text(DUES[due])}{found && tasks ? <> <span className="lz-num task-count">{number(found.total)}</span></> : null}</h2><Button size="sm" onClick={() => { setChosen(new Set()); setDue(null); }}>{text('AllAssigned')}</Button></div> : null}
      {picked.length ? <BulkBar tasks={picked} actions={actions} onAsk={setAsking} onClear={() => setChosen(new Set())} /> : null}
      {list()}
      {found && tasks && tasks.length < found.total ? <Button onClick={() => setAsked({ take: asked.take + FIRST })}>{text('More')}</Button> : null}
      <OpenTask onChanged={load} />
      <TaskDialogs asking={asking} actions={actions} onClose={() => setAsking(null)} />
      <Toasts />
    </>
  );
}

const place = document.getElementById('tasks')!;
place.className = 'task-body';
createRoot(place).render(inPage(<MyTasks />));
