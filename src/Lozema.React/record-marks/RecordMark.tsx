/** @jsxImportSource react */
import type { AnyIcon } from '@lozema/core';
import { Icon, useReader } from '../index';
import { flag } from './icons';
import { markNames, markNamesBy } from './words';

export type RecordMarkKind = 'draft' | 'locked' | 'unsaved' | 'flagged' | 'favorite';

const icons: Record<RecordMarkKind, AnyIcon> = { draft: 'file', locked: 'lock', unsaved: 'edit', flagged: flag, favorite: 'star' };

export interface RecordMarkProps {
  /** What is special about the record right now. */
  kind: RecordMarkKind;
  /** The person behind it, such as whoever holds the lock. Leave it out for a reader who may not see that person: the mark then stands without a name. */
  by?: string | undefined;
  /** Shows only the icon, for a narrow place such as a row of a list. The words stay for screen readers and when the mouse rests on it. */
  quiet?: boolean | undefined;
}

/** What is special about a record right now, as an icon and words. */
export function RecordMark({ kind, by, quiet = false }: RecordMarkProps) {
  const { language } = useReader();
  const [before, after] = by ? markNamesBy[language][kind].split('#') : [markNames[language][kind]];
  const text = <>{before}{by ? <bdi>{by}</bdi> : null}{after}</>;
  return (
    <span className={`lz-mark lz-mark-${kind}`} title={quiet ? `${before}${by ?? ''}${after ?? ''}` : undefined}>
      <Icon name={icons[kind]} />
      <span className={quiet ? 'lz-sr' : undefined}>{text}</span>
    </span>
  );
}
