/** @jsxImportSource react */
import { Button, Callout, Skeleton } from '@lozema/react';
import type { ListResponse } from '@serenity-is/corelib';
import { useEffect, useState } from 'react';
import { ask, momentText, say } from '../Shared/page.tsx';
import { fieldName, type Entry, type Names } from './entries.ts';
import { ActionBadge, EntryChange } from './EntryChange.tsx';

const STEP = 20;

/** Who changed one record, newest first, from the audit log and its archive. A new `version` of the record reads it again. */
export const RecordHistory = ({ type, id, ...rest }: { names: Names; type: string; id: number; version: number | undefined }) => <History {...rest} type={type} of={String(id)} />;

/** What one person changed anywhere, newest first, with the archive. */
export const PersonHistory = ({ names, id }: { names: Names; id: number }) => <History names={names} of={String(id)} version={undefined} />;

/** Without a `type`, `of` is the person who changed something. */
function History({ names, type, of, version }: { names: Names; type?: string; of: string; version: number | undefined }) {
  const [most, setMost] = useState(STEP);
  const [found, setFound] = useState<ListResponse<Entry> | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let isHere = true;
    ask<ListResponse<Entry>>('Audit/AuditEntry/List', { EqualityFilter: type ? { RecordType: type, RecordId: of } : { UserId: of }, WithArchive: true, Take: most }).then(
      now => { if (isHere) { setFound(now); setProblem(null); } },
      (error: Error) => { if (isHere) setProblem(error.message); },
    );
    return () => { isHere = false; };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a new version means that there is a new entry to read
  }, [type, of, version, most]);

  if (problem) return <Callout tone="danger" title={say('Site.Audit.NoHistory')} announce>{problem}</Callout>;
  if (!found) return <Skeleton />;
  const entries = found.Entities ?? [];
  if (!entries.length) return <p>{say('Site.Audit.NothingYet')}</p>;
  return (
    <>
      <ol className="host-history">
        {entries.map(entry => (
          <li key={entry.AuditEntryId}>
            <p><ActionBadge names={names} action={entry.Action} /> <bdi>{type ? entry.Username ?? say('Site.Audit.Server') : `${names.Types[entry.RecordType]?.Name ?? entry.RecordType}: ${entry.RecordName ?? entry.RecordId}`}</bdi> · <span className="lz-num lz-ltr">{momentText(entry.Time)}</span></p>
            {/* What a new record began with is on its page. */}
            {entry.Action === 'Insert' ? null : (
              <dl className="host-facts">
                {entry.Changes.map((change, i) => (
                  // oxlint-disable-next-line react/no-array-index-key -- the changes of an entry never change
                  <div key={i}><dt>{fieldName(names, entry.RecordType, change.Field)}</dt><dd><EntryChange names={names} entry={entry} change={change} wrap /></dd></div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ol>
      {(found.TotalCount ?? 0) > entries.length ? <Button onClick={() => setMost(most + STEP)}>{say('Site.Audit.Older')}</Button> : null}
    </>
  );
}
