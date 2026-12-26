/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Button, Callout, RelativeTime, showToast, Skeleton, StatusDot, Toasts } from '@lozema/react';
import { StatusHistory } from '@lozema/react/advanced-charts';
import { Accordion, Card, KeyValueList } from '@lozema/react/content';
import { stringFormat, type ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ask, inPage, momentText, pageData, reader, say } from '../Shared/page.tsx';
import { everyOf, isRunning, secondsOf, stateOf, type Job, type Run } from './jobs.ts';

const { MayRun: mayRun } = pageData<{ MayRun: boolean }>();
const text = (key: string) => say(`Site.Jobs.${key}`);
const WHILE_RUNNING_MS = 1500;
const USUALLY_MS = 60_000;
const SHOWN_BLOCKS = 30;
const number = (value: number) => formatNumber(value, reader);

function RunTable({ label, runs }: { label: string; runs: readonly Run[] }) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a table wider than a phone must scroll with the keyboard
    <section className="host-scroll host-runs" tabIndex={0} aria-label={label}>
      <table className="host-changes">
        <thead><tr><th scope="col">{text('Started')}</th><th scope="col">{text('Took')}</th><th scope="col">{text('StartedBy')}</th><th scope="col">{text('Result')}</th></tr></thead>
        <tbody>{runs.map(run => {
          const seconds = secondsOf(run);
          return (
            <tr key={run.Id}>
              <th scope="row"><bdi className="lz-num">{momentText(run.Started)}</bdi></th>
              <td>{seconds === null ? '–' : stringFormat(text('Seconds'), number(seconds))}</td>
              <td><bdi>{run.Person ?? text('Itself')}</bdi></td>
              <td>{run.Ended ? <StatusDot tone={run.Failed ? 'danger' : 'success'}><bdi>{run.Result}</bdi></StatusDot> : <StatusDot tone="info" live>{text('Running')}</StatusDot>}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </section>
  );
}

/** `at` is when the server answered. */
function JobCard({ job, at, onRun }: { job: Job; at: number; onRun: () => Promise<void> }) {
  const state = stateOf(job);
  const [last] = job.Runs;
  const [every, count] = everyOf(job.EveryMinutes);
  const ended = job.Runs.filter(run => run.Ended).slice(0, SHOWN_BLOCKS).toReversed();
  const all = stringFormat(text('AllRuns'), number(job.Runs.length));
  const isSoon = job.NextRun !== undefined && Date.parse(job.NextRun) <= at;
  return (
    <Card title={job.Name} actions={(
      <>
        <StatusDot tone={state.tone} live={state.key === 'Running'}>{text(state.key)}</StatusDot>
        {mayRun ? <Button icon="refresh" busy={isRunning(job)} onClick={onRun}>{text('RunNow')}</Button> : null}
      </>
    )}>
      <div className="host-fields">
        <p>{job.About}</p>
        <KeyValueList layout="grid" items={[
          { label: text('Every'), value: job.IsOn ? stringFormat(text(every), number(count)) : text('Off') },
          { label: text('LastRun'), value: last ? <RelativeTime value={last.Started} /> : null },
          { label: text('NextRun'), value: job.NextRun ? (isSoon ? text('Soon') : <RelativeTime value={job.NextRun} />) : null },
          { label: text('Result'), value: last?.Result },
        ]} />
        {ended.length ? <StatusHistory label={job.Name} runs={ended.map(run => ({ id: String(run.Id), tone: run.Failed ? 'danger' : 'success', text: `${momentText(run.Started)}, ${run.Result ?? ''}` }))} /> : null}
        {job.Runs.length ? <Accordion items={[{ id: 'runs', title: all, content: <RunTable label={`${job.Name}: ${all}`} runs={job.Runs} /> }]} /> : null}
      </div>
    </Card>
  );
}

interface State { jobs: Job[] | null; problem: string | null; at: number }

function Jobs() {
  const [{ jobs, problem, at }, setState] = useState<State>({ jobs: null, problem: null, at: 0 });
  const [turn, setTurn] = useState(0);
  /* The jobs that somebody started here. Their end is told, also to a screen reader. */
  const started = useRef(new Set<string>());
  useEffect(() => {
    let isHere = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = async () => {
      let pause = USUALLY_MS;
      if (!document.hidden) try {
        const { Jobs: found } = await ask<ServiceResponse & { Jobs: Job[] }>('Jobs/List', {});
        if (!isHere) return;
        for (const job of found) if (started.current.has(job.Key) && !isRunning(job)) {
          started.current.delete(job.Key);
          showToast(stringFormat(text('Finished'), job.Name), { tone: job.Runs[0]?.Failed ? 'danger' : 'success' });
        }
        if (found.some(isRunning)) pause = WHILE_RUNNING_MS;
        setState({ jobs: found, problem: null, at: Date.now() });
      } catch (error) {
        if (isHere) setState(old => ({ ...old, problem: (error as Error).message }));
      }
      if (isHere) timer = setTimeout(() => void read(), pause);
    };
    void read();
    return () => { isHere = false; clearTimeout(timer); };
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- another turn asks at once instead of at the next time
  }, [turn]);
  const run = async (job: Job) => {
    try {
      await ask('Jobs/Run', { Key: job.Key });
      started.current.add(job.Key);
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
    setTurn(old => old + 1);
  };
  return (
    <>
      <header className="host-record-head"><div><h1 className="lz-in-content">{text('Title')}</h1><p>{text('Help')}</p></div></header>
      {problem ? <Callout tone="danger" title={text('Failed')} announce actions={<Button size="sm" onClick={() => setTurn(turn + 1)}>{text('Again')}</Button>}>{problem}</Callout> : null}
      {jobs ? jobs.map(job => <JobCard key={job.Key} job={job} at={at} onRun={() => run(job)} />) : problem ? null : <Skeleton />}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('jobs')!).render(inPage(<Jobs />));
