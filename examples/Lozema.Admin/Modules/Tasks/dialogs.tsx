/** @jsxImportSource react */
import { Button, CloseButton, Combobox, DatePicker, Dialog, Field, Skeleton } from '@lozema/react';
import { useEffect, useState } from 'react';
import { failed, type Asking, type TaskActions } from './actions.tsx';
import { everybody, type Person, type Task } from './client.ts';
import { number, text } from './parts.tsx';

const about = (tasks: readonly Task[]) => (tasks.length === 1 ? tasks[0]!.Title : text('Chosen', number(tasks.length)));

function DayDialog({ tasks, actions, onClose }: { tasks: readonly Task[]; actions: TaskActions; onClose: () => void }) {
  const [day, setDay] = useState<string | null>(tasks.length === 1 ? (tasks[0]!.DueDate?.slice(0, 10) ?? null) : null);
  const [problem, setProblem] = useState<string>();
  const save = () => {
    if (!day) return setProblem(text('DayNeeded'));
    onClose();
    return actions.change(tasks, { DueDate: day });
  };
  return (
    <Dialog open size="sm" title={text('SetDue')} onClose={onClose} onSubmit={save} footer={<><CloseButton /><Button variant="main" type="submit">{text('Save')}</Button></>}>
      <p className="task-about"><bdi>{about(tasks)}</bdi></p>
      <Field label={text('Day')} required error={problem}><DatePicker value={day} onChange={value => { setDay(value); setProblem(undefined); }} /></Field>
    </Dialog>
  );
}

function PersonDialog({ tasks, actions, onClose }: { tasks: readonly Task[]; actions: TaskActions; onClose: () => void }) {
  const [people, setPeople] = useState<Person[]>();
  const [person, setPerson] = useState<string | null>(null);
  const [problem, setProblem] = useState<string>();
  useEffect(() => { everybody().then(setPeople, (error: Error) => { failed(error); onClose(); }); }, [onClose]);
  const save = () => {
    if (!person) return setProblem(text('PersonNeeded'));
    onClose();
    return actions.change(tasks, { AssigneeId: Number(person) });
  };
  return (
    <Dialog open size="sm" title={text('Delegate')} onClose={onClose} onSubmit={save} footer={<><CloseButton /><Button variant="main" type="submit" disabled={!people}>{text('Assign')}</Button></>}>
      <p className="task-about"><bdi>{about(tasks)}</bdi></p>
      {people ? <Field label={text('Person')} required error={problem}><Combobox items={people.map(one => ({ value: String(one.UserId), text: one.Name }))} value={person} onChange={value => { setPerson(value); setProblem(undefined); }} /></Field> : <Skeleton />}
    </Dialog>
  );
}

/** Loaded when a menu asks for a day or a person, see `TaskDialogs`. */
export default function Dialogs({ asking: { what, tasks }, actions, onClose }: { asking: NonNullable<Asking>; actions: TaskActions; onClose: () => void }) {
  const Asked = what === 'day' ? DayDialog : PersonDialog;
  return <Asked tasks={tasks} actions={actions} onClose={onClose} />;
}
