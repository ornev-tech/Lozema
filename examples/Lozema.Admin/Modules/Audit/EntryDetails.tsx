/** @jsxImportSource react */
import { say } from '../Shared/page.tsx';
import { EntryChange } from './EntryChange.tsx';
import { fieldName, type Entry, type Names } from './entries.ts';

/** Everything that an entry holds. Apart, because the list shows only the first change. */
export function EntryDetails({ names, entry }: { names: Names; entry: Entry }) {
  return (
    <>
      <dl className="host-facts">
        {([['RecordType', names.Types[entry.RecordType]?.Name ?? entry.RecordType], ['RecordName', entry.RecordName], ['RecordId', entry.RecordId], ['IPAddress', entry.IPAddress], ['RequestId', entry.RequestId]] as const).map(([field, value]) => value ? (
          <div key={field}>
            <dt>{say(`Db.Audit.AuditEntry.${field}`)}</dt>
            <dd><bdi>{value}</bdi></dd>
          </div>
        ) : null)}
      </dl>
      {entry.Changes.length === 0 ? <p>{say('Site.Audit.NoValues')}</p> : (
        <table className="host-changes">
          <thead>
            <tr><th scope="col">{say('Site.Audit.Field')}</th><th scope="col">{say('Site.Audit.Change')}</th></tr>
          </thead>
          <tbody>
            {entry.Changes.map((change, i) => (
              // oxlint-disable-next-line react/no-array-index-key -- the changes of an entry never change, and a field can come twice
              <tr key={i}><th scope="row">{fieldName(names, entry.RecordType, change.Field)}</th><td><EntryChange names={names} entry={entry} change={change} wrap /></td></tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
