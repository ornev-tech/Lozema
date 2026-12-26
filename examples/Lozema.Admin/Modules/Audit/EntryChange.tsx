/** @jsxImportSource react */
import { Badge, ValueChange, type Tone } from '@lozema/react';
import { valueName, type Entry, type FieldChange, type Names } from './entries.ts';

const TONES: Record<string, Tone> = { Insert: 'success', Update: 'info', Delete: 'danger' };
export const ActionBadge = ({ names, action }: { names: Names; action: string }) => <Badge tone={TONES[action] ?? 'warning'}>{names.Actions[action] ?? action}</Badge>;

/** One field before and after, with the same component as every other page (F-002). */
export function EntryChange({ names, entry, change, wrap }: { names: Names; entry: Entry; change: FieldChange; wrap?: boolean }) {
  const named = (value: string | number | boolean | undefined) => value !== undefined && valueName(names, entry.RecordType, change, value) !== null;
  const isNamed = named(change.Old) || named(change.New);
  return (
    <ValueChange
      /* A new record had no value before. */
      before={entry.Action === 'Insert' ? undefined : (change.Old ?? null)}
      after={change.New ?? null}
      type={isNamed || change.Type === 'yesNo' ? 'text' : change.Type}
      format={isNamed ? value => valueName(names, entry.RecordType, change, value) ?? String(value) : undefined}
      wrap={wrap}
    />
  );
}
