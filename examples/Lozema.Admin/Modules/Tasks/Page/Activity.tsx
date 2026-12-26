/** @jsxImportSource react */
import { Button, Callout, Skeleton } from '@lozema/react';
import type { ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useState } from 'react';
import { ask, momentText, say } from '../../Shared/page.tsx';
import { sentenceOf, type TaskEvent } from './events.ts';
import type { PartProps } from './parts.ts';

interface History extends ServiceResponse { Events: TaskEvent[]; People: Record<string, string> }
/** As many as the server sends at once. */
const AT_ONCE = 50;
const text = (key: string) => say(`Site.TaskPage.${key}`);

/** What happened to the task, the newest first. */
export default function Activity({ task: { Entity: { TaskId, Version } } }: PartProps) {
  const [found, setFound] = useState<{ events: TaskEvent[]; people: Record<string, string>; hasMore: boolean }>();
  const [problem, setProblem] = useState<string>();
  useEffect(() => {
    let isHere = true;
    ask<History>('Tasks/Task/History', { TaskId }).then(
      ({ Events: events, People: people }) => { if (isHere) { setFound({ events, people, hasMore: events.length === AT_ONCE }); setProblem(undefined); } },
      (error: Error) => { if (isHere) setProblem(error.message); },
    );
    return () => { isHere = false; };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a new version means that something happened
  }, [TaskId, Version]);
  const older = async () => {
    try {
      const { Events: events, People: people } = await ask<History>('Tasks/Task/History', { TaskId, Before: found!.events.at(-1)!.EventId });
      setFound({ events: [...found!.events, ...events], people: { ...found!.people, ...people }, hasMore: events.length === AT_ONCE });
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  if (!found) return problem ? <Callout tone="danger" title={text('NoActivity')} announce>{problem}</Callout> : <Skeleton />;
  const person = (id: number | string) => found.people[id] ?? text('Unknown');
  return (
    <>
      <ol className="host-history">
        {found.events.map(event => (
          <li key={event.EventId}>
            <p><strong><bdi>{event.UserId ? person(event.UserId) : text('TheSystem')}</bdi></strong> · <span className="lz-num lz-ltr">{momentText(event.Time)}</span></p>
            <p><bdi>{sentenceOf(event, person)}</bdi></p>
          </li>
        ))}
      </ol>
      {problem ? <Callout tone="danger" title={text('NoActivity')} announce>{problem}</Callout> : null}
      {found.hasMore ? <Button onClick={older}>{text('Older')}</Button> : null}
    </>
  );
}
