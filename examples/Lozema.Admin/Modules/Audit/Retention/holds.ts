import { toCriteria } from '@lozema/bridge/lists';
import { formatDate, fromMoment, type Reader } from '@lozema/core';
import type { ServiceResponse } from '@serenity-is/corelib';

/** AuditHold of the server. */
export interface Hold {
  Id: number;
  Reason: string;
  RecordType?: string;
  RecordId?: string;
  Username?: string;
  FromTime?: string;
  /** The first moment after the hold. */
  ToTime?: string;
  PlacedDate: string;
  PlacedBy?: string;
  ReleasedDate?: string;
  ReleasedBy?: string;
  ReleaseReason?: string;
}
export interface Retention extends ServiceResponse { Years: number; Recent: number; Archived: number; Oldest?: string; Ended: number; Held: number; Holds: Hold[] }

export interface HoldForm { reason: string; type: string | null; record: string; person: string | null; from: string | null; to: string | null }
export const NEW_HOLD: HoldForm = { reason: '', type: null, record: '', person: null, from: null, to: null };

/* The third part of a condition on a moment is the moment. */
const momentIn = (day: string, is: 'from' | 'above', zone: string) => (toCriteria([{ field: 'x', is, values: [day] }], { x: 'moment' }, zone) as unknown as [unknown, string, string])[2];
/** The first moment of a day of the reader, in UTC. */
const dayAsMoment = (day: string, zone: string): string => momentIn(day, 'from', zone);
/** The first moment after a day of the reader, in UTC. */
const dayAfterAsMoment = (day: string, zone: string): string => momentIn(day, 'above', zone);

/** Both days are those of the reader and included. */
export const toRequest = ({ reason, type, record, person, from, to }: HoldForm, zone: string) => ({
  Reason: reason.trim(),
  RecordType: type,
  RecordId: record.trim() || null,
  UserId: person ? Number(person) : null,
  FromTime: from && dayAsMoment(from, zone),
  ToTime: to && dayAfterAsMoment(to, zone),
});

/** What a hold covers, in the words of the reader. */
export function scopeOf(hold: Hold, types: Readonly<Record<string, string>>, say: (key: string, value?: string) => string, reader: Reader, zone: string): string[] {
  const parts = [
    hold.RecordType && [types[hold.RecordType] ?? hold.RecordType, hold.RecordId].filter(Boolean).join(' '),
    hold.Username && say('ByPerson', hold.Username),
    hold.FromTime && say('Since', formatDate(fromMoment(hold.FromTime, zone).date, reader)),
    hold.ToTime && say('Until', formatDate(fromMoment(new Date(Date.parse(hold.ToTime) - 1).toISOString(), zone).date, reader)),
  ].filter(part => typeof part === 'string' && part !== '') as string[];
  return parts.length ? parts : [say('WholeLog')];
}
