/** @jsxImportSource react */
import { place } from '@lozema/core';
import { Icon } from '@lozema/react';
import type { ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ask, say } from '../../Shared/page.tsx';
import type { Task } from '../client.ts';
import { DueText, Facts, PriorityMark, StatusBadge, TaskNumber } from '../parts.tsx';

/** The first words of a description, without its form. The text is never put into the page as HTML. */
const wordsOf = (html: string | undefined): string => (html ? new DOMParser().parseFromString(html.replace(/<\/(?:p|li|h\d)>/g, ' $&'), 'text/html').body.textContent.trim().replace(/\s+/g, ' ') : '');

/** What a link to a task leads to. A task that the reader may not see shows only the number that stands in the link already. */
export default function TaskPreview({ id, link, onEnter, onLeave }: { id: number; link: HTMLAnchorElement; onEnter: () => void; onLeave: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [task, setTask] = useState<Task | null>();
  useEffect(() => {
    let isWanted = true;
    ask<ServiceResponse & { Entity: Task }>('Tasks/Task/Retrieve', { TaskId: id }).then(({ Entity }) => { if (isWanted) setTask(Entity); }, () => { if (isWanted) setTask(null); });
    return () => { isWanted = false; };
  }, [id]);
  useLayoutEffect(() => {
    const element = panel.current;
    if (task === undefined || !element) return undefined;
    element.showPopover();
    place(element, link);
    const before = link.getAttribute('aria-describedby');
    link.setAttribute('aria-describedby', element.id);
    return () => { if (before) link.setAttribute('aria-describedby', before); else link.removeAttribute('aria-describedby'); };
  }, [task, link]);
  if (task === undefined) return null;
  const words = wordsOf(task?.Description);
  return (
    <div ref={panel} id="task-preview" role="tooltip" popover="manual" className="lz-pop task-preview" onPointerEnter={onEnter} onPointerLeave={onLeave}>
      {task ? <>
        <strong><bdi>{task.Title}</bdi></strong>
        <Facts><TaskNumber id={id} />{task.ProjectName ? <bdi>{task.ProjectName}</bdi> : null}{task.AssigneeName ? <span className="task-mark"><Icon name="user" /><span className="lz-sr">{say('Db.Tasks.Task.AssigneeId')}: </span><bdi>{task.AssigneeName}</bdi></span> : null}</Facts>
        <div className="task-facts"><StatusBadge task={task} /><PriorityMark priority={task.Priority} /><DueText task={task} /></div>
        {words ? <p className="task-preview-words" dir="auto">{words}</p> : null}
      </> : <TaskNumber id={id} />}
    </div>
  );
}
