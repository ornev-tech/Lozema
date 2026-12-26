import { describe, expect, test, vi } from 'vitest';
import type { Task } from '../client.ts';

vi.mock('../../Shared/page.tsx', () => ({ zone: 'Asia/Riyadh' }));
const { changedFields, changesOf, formOf, mergeOver } = await import('./task.ts');

const task = { TaskId: 1, Title: 'أ', Kind: 'task', StatusId: 1, Priority: 'none', Visibility: 'private', OwnerId: 7, Progress: 0, DueDate: '2027-01-20T00:00:00', Version: 1, Tags: ['x'] } as Task;

describe('the form of a task', () => {
  test('nothing is changed before somebody types', () => expect(changedFields(formOf(task), formOf(task))).toEqual([]));
  test('only what was changed is sent, also an emptied field', () => {
    const saved = formOf(task);
    expect(changesOf(saved, { ...saved, DueDate: null, Tags: [] }, task)).toEqual({ DueDate: null, Tags: [] });
  });
  test('a first hour takes the zone of the reader, and a zone that is there stays', () => {
    const saved = formOf(task);
    expect(changesOf(saved, { ...saved, DueTime: '10:00' }, task)).toEqual({ DueTime: '10:00', TimeZone: 'Asia/Riyadh' });
    expect(changesOf(saved, { ...saved, DueTime: '10:00' }, { TimeZone: 'Europe/London' })).toEqual({ DueTime: '10:00' });
    expect(changesOf({ ...saved, DueTime: '10:00' }, saved, { TimeZone: 'Europe/London' })).toEqual({ DueTime: null });
  });
  test('what two people changed is kept from both, and the same field is named', () => {
    const saved = formOf(task);
    const { form, both } = mergeOver(saved, { ...saved, Title: 'ب', Progress: 50 }, { ...saved, Title: 'ج', Priority: 'high' });
    expect(form).toMatchObject({ Title: 'ب', Progress: 50, Priority: 'high' });
    expect(both).toEqual(['Title']);
  });
});
