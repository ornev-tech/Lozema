/** @jsxImportSource react */
import { Button, Callout, SaveBar, SegmentedControl, showToast, Skeleton, Toasts } from '@lozema/react';
import { resolveUrl } from '@serenity-is/corelib';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ask, inPage, momentText, pageData, say } from '../../Shared/page.tsx';
import { onNewTask, type TaskPage } from '../client.ts';
import { StatusBadge, TaskNumber } from '../parts.tsx';
import { TaskMenu } from './TaskMenu.tsx';
import { isPart, TaskParts, type Layout } from './TaskParts.tsx';
import { useTask, type EditedTask } from './useTask.ts';

const { TaskId: id } = pageData<TaskPage & { TaskId: number }>();
const text = (key: string) => say(`Site.TaskPage.${key}`);

function FullTask() {
  const editing = useTask(id);
  const { task, problem, isDirty, isBusy, save, discard, reload } = editing;
  const [layout, setLayout] = useState<Layout>(document.documentElement.dataset['recordLayout'] === 'classic' ? 'classic' : 'tabbed');
  const [open, setOpen] = useState(() => (isPart(location.hash.slice(1)) ? location.hash.slice(1) : 'overview'));
  useEffect(() => onNewTask(reload), [reload]);
  const title = task?.Entity.Title;
  useEffect(() => { if (title) document.title = title; }, [title]);
  if (!task) return problem ? <Callout tone="danger" title={text('NotOpened')} actions={<Button size="sm" onClick={reload}>{say('Site.Tasks.Reload')}</Button>}>{problem}</Callout> : <Skeleton shape="record" />;
  const show = (part: string) => { setOpen(part); history.replaceState(history.state, '', `#${part}`); };
  const choose = async (next: Layout) => {
    setLayout(next);
    try {
      await ask('Settings/Preference/Update', { Choices: { RecordLayout: next } });
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
  };
  const { Entity: one } = task;
  return (
    <>
      <header className="host-record-head">
        <div>
          <h1><bdi>{one.Title}</bdi> <StatusBadge task={one} /></h1>
          <p><TaskNumber id={id} />{one.ParentId && one.ParentTitle ? <> · {text('Under')} <a href={resolveUrl(`~/tasks/${one.ParentId}`)}><bdi>{one.ParentTitle}</bdi></a></> : null} · {say('Db.Tasks.Task.LastChanged')} <span className="lz-num lz-ltr">{momentText(one.LastChanged)}</span></p>
        </div>
        <div className="host-filter-ends">
          <SegmentedControl<Layout> label={say('Site.Settings.RecordLayout')} value={layout} onChange={next => void choose(next)} items={[{ value: 'tabbed', text: say('Site.Settings.Tabbed') }, { value: 'classic', text: say('Site.Settings.Classic') }]} />
          <TaskMenu editing={editing as EditedTask} onGone={() => location.assign(resolveUrl('~/tasks/mine'))} />
        </div>
      </header>
      {one.ArchivedDate ? <Callout title={text('InArchive')} /> : null}
      <TaskParts editing={editing as EditedTask} layout={layout} open={open} onOpen={show} />
      <SaveBar dirty={isDirty} saving={isBusy} onSave={() => void save()} onDiscard={discard} />
    </>
  );
}

const place = document.getElementById('task')!;
place.className = '';
createRoot(place).render(inPage(<><FullTask /><Toasts /></>));
