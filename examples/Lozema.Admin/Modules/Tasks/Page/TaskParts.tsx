/** @jsxImportSource react */
import { Callout, ErrorSummary, FormSection, Skeleton, Tabs } from '@lozema/react';
import { stringFormat } from '@serenity-is/corelib';
import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { reader, say } from '../../Shared/page.tsx';
import { parts } from './parts.ts';
import { fieldTitle, type EditedTask } from './useTask.ts';

export type Layout = 'tabbed' | 'classic';
const text = (key: string, ...values: string[]) => stringFormat(say(`Site.TaskPage.${key}`), ...values);
/* Asked for at once and not waited for: the name of the task and its tabs stand there before the fields. */
const overview = import('./Overview.tsx');
const Overview = lazy(() => overview);
const contents = new Map(parts.map(part => [part.id, lazy(part.load)]));
const OVERVIEW = 'overview';
export const isPart = (id: string): boolean => id === OVERVIEW || contents.has(id);

/** Shows an element that lives outside the layouts. */
function Place({ element }: { element: HTMLElement }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.append(element); }, [element]);
  return <div ref={box} />;
}

/** The fields and all parts of a task, as tabs or one below the other. Each part is made once and moved, so nothing typed is lost when the layout changes. */
export function TaskParts({ editing, layout, open, onOpen }: { editing: EditedTask; layout: Layout; open: string; onOpen: (id: string) => void }) {
  const { task, errors, attempt, conflict, reload } = editing;
  const [places] = useState(() => new Map([OVERVIEW, ...parts.map(part => part.id)].map(id => [id, document.createElement('div')])));
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set([open]));
  if (!visited.has(open)) setVisited(new Set([...visited, open]));
  const wrong = errors.filter(error => error.fieldId).length;
  return (
    <>
      {conflict ? <Callout tone="warning" title={text('Conflict')} announce>{conflict.length ? text('ConflictBoth', conflict.map(fieldTitle).join(reader.language === 'ar' ? '، ' : ', ')) : text('ConflictMerged')}</Callout> : null}
      <ErrorSummary errors={errors} attempt={attempt} />
      {layout === 'tabbed' ? (
        <Tabs label={text('Task')} selected={open} onSelect={onOpen} items={[
          { id: OVERVIEW, label: text('Overview'), errors: wrong || undefined, content: <Place element={places.get(OVERVIEW)!} /> },
          ...parts.map(part => ({ id: part.id, label: say(part.title), count: part.count?.(task.Entity) || undefined, content: <Place element={places.get(part.id)!} /> })),
        ]} />
      ) : (
        <div className="host-fields task-classic">
          <Place element={places.get(OVERVIEW)!} />
          {parts.map(part => <FormSection key={part.id} title={say(part.title)}><div className="lz-wide" id={part.id}><Place element={places.get(part.id)!} /></div></FormSection>)}
        </div>
      )}
      {createPortal(<Suspense fallback={<Skeleton shape="record" />}><Overview editing={editing} /></Suspense>, places.get(OVERVIEW)!)}
      {parts.filter(part => layout === 'classic' || visited.has(part.id)).map(part => {
        const Content = contents.get(part.id)!;
        return createPortal(<Suspense fallback={<Skeleton />}><Content task={task} reload={reload} /></Suspense>, places.get(part.id)!, part.id);
      })}
    </>
  );
}
