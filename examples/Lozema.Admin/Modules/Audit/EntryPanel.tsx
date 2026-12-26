/** @jsxImportSource react */
import { SidePanel } from '@lozema/react';
import { momentText, say } from '../Shared/page.tsx';
import type { Entry, Names } from './entries.ts';
import { ActionBadge } from './EntryChange.tsx';
import { EntryDetails } from './EntryDetails.tsx';
import { PersonLink } from './PersonLink.tsx';

/** One entry with every old and new value. The page loads it when an entry is opened. */
export default function EntryPanel({ names, maySeePeople, entry, onClose }: { names: Names; maySeePeople: boolean; entry: Entry; onClose: () => void }) {
  return (
    <SidePanel open title={say('Site.Audit.Details')} onClose={onClose}>
      <p><ActionBadge names={names} action={entry.Action} /></p>
      <p><span className="lz-num" dir="ltr">{momentText(entry.Time)}</span> · {maySeePeople && entry.UserId && entry.Username ? <PersonLink id={entry.UserId} username={entry.Username} /> : <bdi>{entry.Username ?? say('Site.Audit.Server')}</bdi>}</p>
      <EntryDetails names={names} entry={entry} />
    </SidePanel>
  );
}
