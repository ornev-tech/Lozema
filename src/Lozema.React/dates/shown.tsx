/** @jsxImportSource react */
import { formatAgo, formatDate, formatDateTime, formatHijri, formatLongDate, fromMoment } from '@lozema/core';
import { Tooltip } from '../actions/Tooltip';
import { useDateSettings, useReader, useTexts } from '../shared/reader';
import { useNow, useZone } from './useDates';

const WEEK = 604_800_000;

/** The Umm al-Qura date in brackets, to stand beside a Gregorian date. */
export function HijriDate({ value }: { value: string }) {
  const reader = useReader();
  const texts = useTexts();
  return <bdi className="lz-soft">({texts.hijriSame.replace('#', formatHijri(value, reader))})</bdi>;
}

/** A stored date as the person reads it. The Hijri date follows when it is turned on. */
export function DateText({ value, hijri }: { value: string; hijri?: boolean | undefined }) {
  const reader = useReader();
  const settings = useDateSettings();
  return (
    <>
      <time dateTime={value}>
        <bdi className="lz-num lz-ltr">{formatDate(value, reader)}</bdi>
      </time>
      {(hijri ?? settings.hijri) ? (
        <>
          {' '}
          <HijriDate value={value} />
        </>
      ) : null}
    </>
  );
}

/** How long ago a moment was, renewed every minute. The exact time shows for the pointer and the keyboard. From a week on it is the date. */
export function RelativeTime({ value }: { value: string }) {
  const reader = useReader();
  const now = useNow();
  const { date, time } = fromMoment(value, useZone());
  const isOld = Math.abs(Date.parse(now) - Date.parse(value)) >= WEEK;
  return (
    <Tooltip text={formatDateTime(`${date}T${time}`, reader)}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the exact time must be reachable with the keyboard */}
      <time dateTime={value} tabIndex={0}>
        {isOld ? formatLongDate(date, reader) : formatAgo(value, now, reader)}
      </time>
    </Tooltip>
  );
}
