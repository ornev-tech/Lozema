import { showToast, type FormError } from '@lozema/react';
import type { ServiceResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useState } from 'react';
import { ask, Refusal, say } from '../../Shared/page.tsx';
import { changedFields, changesOf, formOf, mergeOver, type FieldName, type OpenTask, type TaskForm } from './task.ts';

export const fieldId = (field: FieldName): string => `task-${field}`;
export const fieldTitle = (field: FieldName): string => say(`Db.Tasks.Task.${field}`);
const read = (TaskId: number) => ask<OpenTask>('Tasks/Task/Retrieve', { TaskId });
const text = (key: string) => say(`Site.TaskPage.${key}`);

interface Edited { task: OpenTask; saved: TaskForm; form: TaskForm }

/** One open task with what was typed into it, for the panel and for the page. `onChanged` runs after each change that is stored. */
export function useTask(id: number, onChanged?: () => void) {
  const [edited, setEdited] = useState<Edited>();
  const [problem, setProblem] = useState<string>();
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  /** Fields that hold something which is not a date, an hour or a number. */
  const [unread, setUnread] = useState<readonly FieldName[]>([]);
  /** Counts up to empty such fields, because only the field knows what was typed in it. */
  const [edition, setEdition] = useState(0);
  const [conflict, setConflict] = useState<FieldName[] | null>(null);

  /** What the server has now, under what was typed since `sent`. */
  const show = useCallback((now: OpenTask, sent?: TaskForm) => setEdited(before => {
    const saved = formOf(now.Entity);
    return { task: now, saved, form: before ? mergeOver(sent ?? before.saved, before.form, saved).form : saved };
  }), []);
  const reload = useCallback(() => { read(id).then(now => { show(now); setProblem(undefined); }, (error: Error) => setProblem(error.message)); }, [id, show]);
  useEffect(() => {
    let isHere = true;
    read(id).then(now => {
      if (!isHere) return;
      show(now);
      /* For "Recently viewed". Nobody waits for it. */
      void ask('Tasks/Mark/Seen', { TaskId: id }).catch(() => {});
    }, (error: Error) => { if (isHere) setProblem(error.message); });
    return () => { isHere = false; };
  }, [id, show]);

  const fail = (...found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); };
  const change = (part: Partial<TaskForm>) => setEdited(now => now && { ...now, form: { ...now.form, ...part } });
  const isDirty = Boolean(edited) && (unread.length > 0 || changedFields(edited!.saved, edited!.form).length > 0);

  const save = async (): Promise<boolean> => {
    if (!edited || isBusy) return false;
    const { task, saved, form } = edited;
    const wrong: FormError[] = [...(form.Title.trim() ? [] : [{ fieldId: fieldId('Title'), message: text('TitleNeeded') }]), ...unread.map(field => ({ fieldId: fieldId(field), message: text('NotReadable').replace('{0}', fieldTitle(field)) }))];
    if (wrong.length) { fail(...wrong); return false; }
    setBusy(true);
    try {
      await ask('Tasks/Task/Update', { TaskId: id, Version: task.Entity.Version, Entity: changesOf(saved, form, task.Entity) });
      setErrors([]);
      setConflict(null);
      show(await read(id), form);
      showToast(text('Saved'));
      onChanged?.();
      return true;
    } catch (error) {
      if (error instanceof Refusal && error.code === 'ConcurrencyConflict') await takeOver(saved, form);
      else {
        const field = error instanceof Refusal && error.field && error.field in form ? fieldId(error.field as FieldName) : undefined;
        fail({ message: (error as Error).message, fieldId: field });
      }
      return false;
    } finally {
      setBusy(false);
    }
  };
  const takeOver = async (saved: TaskForm, form: TaskForm) => {
    try {
      const now = await read(id);
      setConflict(mergeOver(saved, form, formOf(now.Entity)).both);
      setErrors([]);
      show(now);
    } catch (error) {
      fail({ message: (error as Error).message });
    }
  };
  const discard = () => { setEdited(now => now && { ...now, form: now.saved }); setUnread([]); setEdition(count => count + 1); setErrors([]); setConflict(null); };

  /** Something that is stored at once, beside the form: following, a favorite, the archive. */
  const act = async (service: string, request: object, done?: string): Promise<boolean> => {
    try {
      const { Failed } = await ask<ServiceResponse & { Failed?: { Message: string }[] }>(service, request);
      if (Failed?.[0]) throw new Error(Failed[0].Message);
      if (done) showToast(done);
      onChanged?.();
      return true;
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
      return false;
    }
  };

  return {
    id, ...edited, problem, errors, attempt, isBusy, isDirty, conflict, edition, change, save, discard, reload, act,
    /** For fields that can hold something unreadable. */
    typed: (field: FieldName, value: TaskForm[FieldName], wrong: string | null) => {
      change({ [field]: value });
      setUnread(now => (Boolean(wrong) === now.includes(field) ? now : wrong ? [...now, field] : now.filter(one => one !== field)));
    },
  };
}
export type Editing = ReturnType<typeof useTask>;
/** Once the task is there. */
export type EditedTask = Editing & Edited;
