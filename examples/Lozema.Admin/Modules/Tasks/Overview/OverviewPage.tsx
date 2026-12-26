/** @jsxImportSource react */
import { Button, Callout, ProgressBar, Skeleton, Toasts } from '@lozema/react';
import { KpiTile } from '@lozema/react/charts';
import { stringFormat, type ListResponse, type ServiceResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { PageActions } from '../../Shared/PageActions.tsx';
import { ask, inPage, momentText, say, zone } from '../../Shared/page.tsx';
import { listTasks, may, newTask, onNewTask, type Task } from '../client.ts';
import { OpenTask } from '../openTask.tsx';
import { DueText, Facts, number, StatusBadge, TaskNumber, text as shared } from '../parts.tsx';

const text = (key: string, ...values: string[]) => stringFormat(say(`Site.TaskOverview.${key}`), ...values);
const MINE = 'tasks/mine';
const SHOWN = 6;

/* Each number is counted with the same conditions as the list that it opens, see TaskEndpoint.Count and the views of MyTasksPage. */
const FIGURES = { Overdue: 'due=overdue', Today: 'due=today', Week: 'due=week', NoDate: 'due=none', Reviewing: 'view=Reviewing', Delegated: 'view=Delegated' } as const;
type Counts = ServiceResponse & Record<keyof typeof FIGURES, number>;
interface Project { ProjectId: number; Name: string; Code: string; TargetDate?: string; Tasks: number; TasksDone: number }

const QUESTIONS = {
  counts: () => ask<Counts>('Tasks/Task/Count', { TimeZone: zone }),
  next: () => listTasks({ Filter: { Scope: 'assigned', Open: true }, Sort: ['DueDate', 'TaskId'], Take: SHOWN }).then(({ Entities = [] }) => Entities.filter(task => task.DueDate)),
  latest: () => listTasks({ Sort: ['LastChanged DESC', 'TaskId DESC'], Take: SHOWN }).then(({ Entities = [] }) => Entities),
  projects: () => ask<ListResponse<Project>>('Tasks/Project/List', { Sort: ['TargetDate', 'Name'], Criteria: ['is null', ['CompletedDate']], Take: SHOWN }).then(({ Entities = [] }) => Entities),
};
type Question = keyof typeof QUESTIONS;
type Answer<Of extends Question> = Awaited<ReturnType<(typeof QUESTIONS)[Of]>>;

/** One part of the page. It loads and fails alone, and the last answer stays while it loads again. */
function Part<Of extends Question>({ of, turn, children }: { of: Of; turn: number; children: (answer: Answer<Of>) => ReactNode }) {
  const [state, setState] = useState<{ asked?: string; answer?: Answer<Of>; problem?: string }>({});
  const [again, setAgain] = useState(0);
  const asked = `${turn}.${again}`;
  useEffect(() => {
    let isWanted = true;
    (QUESTIONS[of]() as Promise<Answer<Of>>).then(answer => { if (isWanted) setState({ asked, answer }); }, (error: Error) => { if (isWanted) setState({ asked, problem: error.message || text('NotLoaded') }); });
    return () => { isWanted = false; };
  }, [of, asked]);
  if (state.problem) return <Callout tone="danger" title={text('NotLoaded')} announce actions={<Button size="sm" onClick={() => setAgain(again + 1)}>{shared('Reload')}</Button>}>{state.problem}</Callout>;
  return <div aria-busy={state.asked !== asked}>{state.answer ? children(state.answer) : <Skeleton />}</div>;
}

function Card({ title, link, children }: { title: string; link?: { href: string; text: string }; children: ReactNode }) {
  return (
    <section className="host-card" aria-label={title}>
      <div className="host-card-head"><h2>{title}</h2>{link ? <a href={link.href}>{link.text}</a> : null}</div>
      {children}
    </section>
  );
}

const Rows = ({ tasks, empty, isLatest = false }: { tasks: readonly Task[]; empty: string; isLatest?: boolean }) => tasks.length ? (
  <ul className="task-brief">{tasks.map(task => (
    <li key={task.TaskId} data-task={task.TaskId}>
      <div className="task-what">
        <a href={`?task=${task.TaskId}`}><bdi>{task.Title}</bdi></a>
        <Facts><TaskNumber id={task.TaskId} />{task.ProjectName ? <bdi>{task.ProjectName}</bdi> : null}{isLatest ? <span><bdi className="lz-num" dir="ltr">{momentText(task.LastChanged)}</bdi></span> : null}</Facts>
      </div>
      <div className="task-state">{isLatest ? null : <DueText task={task} />}<StatusBadge task={task} /></div>
    </li>
  ))}</ul>
) : <p>{empty}</p>;

function Overview() {
  const [turn, setTurn] = useState(0);
  const load = useCallback(() => setTurn(now => now + 1), []);
  useEffect(() => onNewTask(load), [load]);
  return (
    <>
      {may('Create') ? <PageActions><div className="task-tools"><Button variant="main" icon="plus" onClick={() => newTask()}>{shared('New')}</Button></div></PageActions> : null}
      <Part of="counts" turn={turn}>{counts => (
        <ul className="task-figures" aria-label={text('Mine')}>{(Object.keys(FIGURES) as (keyof typeof FIGURES)[]).map(figure => (
          <li key={figure} data-figure={figure}><KpiTile label={text(figure)} value={number(counts[figure])} href={`${MINE}?${FIGURES[figure]}`} action={text('Show')} /></li>
        ))}</ul>
      )}</Part>
      <div className="task-halves">
        <div>
        <Card title={text('Next')} link={{ href: MINE, text: text('AllMine') }}><Part of="next" turn={turn}>{tasks => <Rows tasks={tasks} empty={text('NothingNext')} />}</Part></Card>
        <Card title={text('Projects')}><Part of="projects" turn={turn}>{projects => projects.length ? (
          <ul className="task-brief">{projects.map(project => (
            <li key={project.ProjectId} data-project={project.ProjectId}>
              <div className="task-what"><bdi>{project.Name}</bdi><Facts><bdi className="lz-num" dir="ltr">{project.Code}</bdi></Facts></div>
              {project.Tasks ? <ProgressBar label={text('DoneOf', number(project.TasksDone), number(project.Tasks))} value={project.TasksDone} max={project.Tasks} /> : <span className="lz-muted">{text('NoTasks')}</span>}
            </li>
          ))}</ul>
        ) : <p>{text('NoProjects')}</p>}</Part></Card>
        </div>
        <Card title={text('Latest')}><Part of="latest" turn={turn}>{tasks => <Rows isLatest tasks={tasks} empty={text('NothingLatest')} />}</Part></Card>
      </div>
      <OpenTask onChanged={load} />
      <Toasts />
    </>
  );
}

const place = document.getElementById('tasks')!;
place.className = 'task-body';
createRoot(place).render(inPage(<Overview />));
