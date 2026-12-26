/** @jsxImportSource react */
import { ActivityFeed } from '@lozema/react/content';
import type { Entry } from '../Audit/entries.ts';
import { say } from '../Shared/page.tsx';
import type { PageData } from './dashboard.ts';

/** A file of its own, loaded when the part stands on the dashboard. */
export default function LatestChanges({ entries, names }: { entries: readonly Entry[]; names: Pick<PageData, 'AuditActions' | 'RecordTypes'> }) {
  return entries.length === 0 ? <p>{say('Site.Dashboard.NoActivity')}</p> : (
    <ActivityFeed entries={entries.map(({ AuditEntryId, Time, Action, RecordType, RecordName, RecordId, Username }) => ({
      id: String(AuditEntryId),
      time: Time,
      text: <>{names.AuditActions[Action] ?? Action}: {names.RecordTypes[RecordType] ?? RecordType} <bdi>{RecordName ?? RecordId}</bdi></>,
      ...(Username ? { actor: Username, detail: <p className="lz-muted"><bdi>{Username}</bdi></p> } : {}),
    }))} />
  );
}
