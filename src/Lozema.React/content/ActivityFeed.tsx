/** @jsxImportSource react */
import { formatLongDate, fromMoment, type AnyIcon } from '@lozema/core';
import type { ReactNode } from 'react';
import { Button, Icon, RelativeTime, useDateSettings, useReader, useTexts } from '../index';
import { Avatar } from './people';

export interface ActivityEntry {
  id: string;
  /** The moment, with its zone. */
  time: string;
  /**
   * The whole sentence, translated as one: "غيّرت سارة الحالة". Never joined from a name and a verb, because the verb
   * changes with the person. Without a known person use the passive: "تغيّرت الحالة".
   */
  text: ReactNode;
  /** Who did it, for the avatar. Without one the icon shows. */
  actor?: string | undefined;
  image?: string | undefined;
  icon?: AnyIcon | undefined;
  /** Under the sentence, such as the old and the new value. */
  detail?: ReactNode;
}
export interface ActivityFeedProps {
  /** The newest first. */
  entries: readonly ActivityEntry[];
  /** Puts the entries of one day under its date. */
  byDay?: boolean | undefined;
  /** The level of the headings with the dates. */
  level?: 3 | 4 | undefined;
  onMore?: (() => void) | undefined;
  loadingMore?: boolean | undefined;
}

/** What happened to a record. */
export function ActivityFeed({ entries, byDay = false, level = 3, onMore, loadingMore = false }: ActivityFeedProps) {
  const texts = useTexts();
  const reader = useReader();
  const zone = useDateSettings().timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const Heading = `h${level}` as const;
  const list = (part: readonly ActivityEntry[]) => (
    <ul className="lz-feed">
      {part.map(({ id, time, text, actor, image, icon = 'history', detail }) => (
        <li key={id}>
          {actor ? <Avatar name={actor} image={image} /> : <span className="lz-avatar"><Icon name={icon} /></span>}
          <div>
            <p>{text}</p>
            <p className="lz-muted"><RelativeTime value={time} /></p>
            {detail}
          </div>
        </li>
      ))}
    </ul>
  );
  const days = new Map<string, ActivityEntry[]>();
  if (byDay)
    for (const entry of entries) {
      const { date } = fromMoment(entry.time, zone);
      days.set(date, [...(days.get(date) ?? []), entry]);
    }
  return (
    <div className="lz-feed-box">
      {byDay
        ? [...days].map(([date, part]) => (
            <section key={date}>
              <Heading>{formatLongDate(date, reader)}</Heading>
              {list(part)}
            </section>
          ))
        : list(entries)}
      {onMore ? <Button busy={loadingMore} onClick={onMore}>{texts.showMore}</Button> : null}
    </div>
  );
}
