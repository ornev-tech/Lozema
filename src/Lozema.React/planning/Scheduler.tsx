/** @jsxImportSource react */
import { addDays, arrowStep, daysBetween, formatClock, formatCount, formatLongDate, formatNumber, fromMoment, isRtl, minutesOf, timeOf, type Weekday } from '@lozema/core';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { announce, Button, EmptyState, Field, IconButton, PopoverButton, SegmentedControl, Select, Skeleton, Spinner, useDateSettings, useReader } from '../index';
import { classes } from '../shared/styles';
import { FULL_DAY, hoursOf, lanesOf, momentsOf, periodOf, shifted, takingsOf, type SchedulerChange, type SchedulerEvent, type SchedulerPeriod, type SchedulerRow, type SchedulerView, type Taking } from './hours';
import { pullIn, type Pulled } from './pull';
import { eventCount, useWords } from './words';

export interface SchedulerProps {
  /** What is planned, such as "Shifts of the warehouse". */
  label: string;
  /** People, rooms or machines. */
  rows: readonly SchedulerRow[];
  /** Those of the period that is shown. Others do no harm. */
  events: readonly SchedulerEvent[];
  view: SchedulerView;
  onViewChange: (view: SchedulerView) => void;
  /** Any day of the period. */
  date: string;
  onDateChange: (date: string) => void;
  /** Runs at the start and when other days are shown, to load their events. */
  onPeriod?: ((period: SchedulerPeriod) => void) | undefined;
  /** An event was given another time or row. Give it back at its new place, or leave it where it was. */
  onChange?: ((change: SchedulerChange) => void) | undefined;
  /** Shows a button in every row that starts a new event. */
  onAdd?: ((place: { row: string; day: string }) => void) | undefined;
  /** The hours of work, by the clocks of the page. Other hours show when something takes place there. */
  work?: { from: string; to: string; days?: readonly Weekday[] | undefined } | undefined;
  /** The minutes of one step when an event is moved. */
  step?: 5 | 10 | 15 | 30 | 60 | undefined;
  /** Everything can be read and nothing moved. Without `onChange` it is so too. */
  readOnly?: boolean | undefined;
  loading?: boolean | undefined;
  /** New events are on their way, and the old ones stay meanwhile. */
  busy?: boolean | undefined;
  /** Said when there are no rows. */
  empty?: string | undefined;
}

type Part = 'all' | 'start' | 'end';
interface Taken {
  taking: Taking;
  part: Part;
  /** Pixels of one minute, and 1 or -1 for the direction in which time goes. */
  minute: number;
  sign: 1 | -1;
}
/** Shorter ones could not be hit. */
const LEAST = 30;
const usual = { from: '08:00', to: '18:00' };
const weekdayOf = (day: string) => new Date(`${day}T00:00Z`).getUTCDay() as Weekday;

/** Who does what at which hour: one row for each person or room. Events are pulled, stretched, or moved with the keyboard. */
export function Scheduler({ label, rows, events, view, onViewChange, date, onDateChange, onPeriod, onChange, onAdd, work = usual, step = 15, readOnly = false, loading = false, busy = false, empty }: SchedulerProps): ReactNode {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const { weekStart = 0, now, timeZone, hour12 } = useDateSettings();
  const [present, setPresent] = useState(() => new Date().toISOString());
  useEffect(() => {
    if (now) return undefined;
    const timer = setInterval(() => setPresent(new Date().toISOString()), 60_000);
    return () => clearInterval(timer);
  }, [now]);
  const zone = timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = fromMoment(now ?? present, zone);
  const { from, to } = periodOf(view, date, weekStart);
  const tell = useEffectEvent((period: SchedulerPeriod) => onPeriod?.(period));
  useEffect(() => tell({ from, to }), [from, to]);

  const box = useRef<HTMLElement>(null);
  const [wish, setWish] = useState<Taking | null>(null);
  const takings = takingsOf(events, { from, to }, zone);
  const mayMove = (event: SchedulerEvent) => !readOnly && onChange !== undefined && !event.fixed;
  const locale = `${reader.language === 'ar' ? 'ar' : 'en-GB'}-u-ca-gregory-nu-${reader.digits ?? 'latn'}`;
  const say = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00Z`));
  const clock = (minutes: number) => formatClock(timeOf(((minutes % FULL_DAY) + FULL_DAY) % FULL_DAY), reader, hour12);
  const span = (one: Taking) => `${clock(one.from)} – ${clock(one.to)}`;

  /* The button of the event that was moved with keys keeps the focus, also in another row. */
  const focus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!focus.current) return;
    const button = box.current?.querySelector<HTMLElement>(`[data-event="${CSS.escape(focus.current)}"] > button`);
    focus.current = null;
    if (button !== document.activeElement && !button?.parentElement?.querySelector('[role=dialog]')) button?.focus();
  });
  const change = (was: Taking, next: Taking) => {
    if (was.from === next.from && was.to === next.to && was.day === next.day && was.row === next.row) return;
    onChange?.({ event: was.event, day: was.day, ...momentsOf(next, zone), row: next.row });
    const row = rows.find(one => one.id === next.row);
    const day = addDays(next.day, Math.floor(next.from / FULL_DAY));
    announce(words.moved.replace('#', was.event.title).replace('$', `${view === 'week' || day !== was.day ? `${formatLongDate(day, reader)} ` : ''}${span(next)}`).replace('%', row?.text ?? ''));
  };
  const moveBy = (one: Taking, by: -1 | 1, part: Part = 'all') => {
    const next = view === 'week' ? { ...one, day: addDays(one.day, by) } : shifted(one, by * step, part, step);
    const start = addDays(next.day, Math.floor(next.from / FULL_DAY));
    focus.current = `${one.event.id} ${start}`;
    change(one, next);
  };
  const toRow = (one: Taking, row: string | undefined) => {
    if (row === undefined || row === one.row) return;
    focus.current = one.key;
    change(one, { ...one, row });
  };

  const days = Array.from({ length: daysBetween(from, to) + 1 }, (_, at) => addDays(from, at));
  const hours = hoursOf(wish ? [...takings, wish] : takings, date, work);
  const isOff = (day: string) => work.days !== undefined && !work.days.includes(weekdayOf(day));

  const take = useEffectEvent((target: Element): Taken | null => {
    const element = target.closest<HTMLElement>('[data-event]');
    const taking = takings.find(one => one.key === element?.dataset['event']);
    if (!element || !taking || !mayMove(taking.event) || target.closest('[popover]')) return null;
    const track = element.parentElement!.getBoundingClientRect();
    return { taking, part: (target.closest<HTMLElement>('[data-end]')?.dataset['end'] ?? 'all') as Part, minute: track.width / (hours.to - hours.from), sign: isRtl(element) ? -1 : 1 };
  });
  /** Where it would be if it were let go here. */
  const placeOf = ({ taking, part, minute, sign }: Taken, { dx, x, y }: Pulled): Taking => {
    const row = part === 'all' ? [...box.current!.querySelectorAll<HTMLElement>('tr[data-row]')].find(one => {
      const { top, bottom } = one.getBoundingClientRect();
      return y >= top && y < bottom;
    })?.dataset['row'] ?? taking.row : taking.row;
    if (view === 'day') return { ...shifted(taking, Math.round((sign * dx) / minute / step) * step, part, step), row };
    const day = [...box.current!.querySelectorAll<HTMLElement>('thead [data-day]')].find(one => {
      const { left, right } = one.getBoundingClientRect();
      return x >= left && x < right;
    })?.dataset['day'];
    return { ...taking, day: day ?? taking.day, row };
  };
  const last = useRef<Taking | null>(null);
  const pulled = useEffectEvent((taken: Taken, by: Pulled) => {
    last.current = placeOf(taken, by);
    setWish(last.current);
  });
  const ended = useEffectEvent((taken: Taken, isDropped: boolean) => {
    setWish(null);
    if (!isDropped) announce(words.undone.replace('#', taken.taking.event.title));
    else if (last.current) change(taken.taking, last.current);
    last.current = null;
  });
  const isShown = !loading && rows.length > 0;
  const canMove = !readOnly && onChange !== undefined;
  useEffect(() => (isShown && canMove && box.current ? pullIn<Taken>(box.current, { take: target => take(target), onPull: (taken, by) => pulled(taken, by), onEnd: (taken, isDropped) => ended(taken, isDropped) }) : undefined), [isShown, canMove]);

  /* On a phone the day opens at the first event, or at the present hour. */
  const first = takings.reduce((least, one) => Math.min(least, one.from), date === today.date ? minutesOf(today.time) : hours.to);
  const scroll = useEffectEvent(() => {
    const element = box.current;
    const track = element?.querySelector<HTMLElement>('.lz-plan-track');
    if (!element || !track || view !== 'day') return;
    const at = Math.max(0, ((first - hours.from) / (hours.to - hours.from)) * track.offsetWidth - 16);
    element.scrollLeft = isRtl(element) ? -at : at;
  });
  useLayoutEffect(() => {
    if (isShown) scroll();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- another view or day opens at its own first event
  }, [isShown, view, date]);

  if (loading) return <Skeleton shape="list" />;
  if (!rows.length) return <EmptyState kind="noData" title={empty ?? words.noRows} />;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, one: Taking) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || !mayMove(one.event) || (event.target as HTMLElement).closest('[popover]')) return;
    const sideways = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!sideways && !down) return;
    event.preventDefault();
    if (down) toRow(one, rows[rows.findIndex(row => row.id === one.row) + down]?.id);
    else if (!event.shiftKey || view === 'day') moveBy(one, sideways as -1 | 1, event.shiftKey ? 'end' : 'all');
  };
  const item = (one: Taking, style?: CSSProperties) => {
    const { event } = one;
    const isFree = mayMove(event);
    return (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys come from the button inside
      <li key={one.key} data-event={one.key} className={classes(wish?.key === one.key && 'lz-plan-taken')} style={style} onKeyDown={key => onKeyDown(key, one)}>
        <PopoverButton variant="quiet" className={classes('lz-plan-event', event.tone && event.tone !== 'neutral' && `lz-plan-${event.tone}`)} label={`${clock(one.from)} \u2068${event.title}\u2069`} heading={event.title} aria-keyshortcuts={isFree ? 'Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown' : undefined}>
          <div className="lz-plan-more">
            <p>{formatLongDate(one.day, reader)} <bdi className="lz-num">{span(one)}</bdi></p>
            {event.detail ? <p><bdi>{event.detail}</bdi></p> : null}
            {event.href ? <p><a href={event.href}>{words.open}</a></p> : null}
            {isFree ? (
              <>
                <fieldset>
                  <legend className="lz-sr">{words.change}</legend>
                  <Button size="sm" onClick={() => moveBy(one, -1)}>{view === 'week' ? words.dayEarlier : words.sooner}</Button>
                  <Button size="sm" onClick={() => moveBy(one, 1)}>{view === 'week' ? words.dayLater : words.after}</Button>
                  {view === 'day' ? <><Button size="sm" onClick={() => moveBy(one, -1, 'end')}>{words.shorter}</Button><Button size="sm" onClick={() => moveBy(one, 1, 'end')}>{words.longer}</Button></> : null}
                </fieldset>
                {rows.length > 1 ? <Field label={words.moveTo}><Select items={rows.map(row => ({ value: row.id, text: row.text }))} value={one.row} onChange={row => toRow(one, row ?? undefined)} /></Field> : null}
              </>
            ) : null}
          </div>
        </PopoverButton>
        {isFree && view === 'day' ? <><span data-end="start" /><span data-end="end" /></> : null}
      </li>
    );
  };
  const place = (one: Taking, lane: number) => {
    const before = daysBetween(one.day, date) * FULL_DAY;
    const whole = hours.to - hours.from;
    const [a, b] = [Math.max(hours.from, one.from - before), Math.min(hours.to, one.to - before)];
    return { '--lz-min': `${(100 * (a - hours.from)) / whole}%`, '--lz-width': `${(100 * Math.max(LEAST, b - a)) / whole}%`, '--lz-row': lane };
  };
  const part = (minutes: string) => Math.max(0, Math.min(100, (100 * ((minutesOf(minutes) || (minutes === '00:00' && minutes === work.to ? FULL_DAY : 0)) - hours.from)) / (hours.to - hours.from)));
  const ghost = (one: Taking) => <span aria-hidden="true">{view === 'day' ? <bdi className="lz-num">{span(one)}</bdi> : one.event.title}</span>;
  const title = view === 'day' ? `${say(date, { weekday: 'long' })} ${formatLongDate(date, reader)}` : `${say(from, { day: 'numeric', month: 'long' })} – ${say(to, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const steps = Array.from({ length: (hours.to - hours.from) / 60 }, (_, at) => hours.from + at * 60);
  return (
    <section className="lz-plan" aria-label={label} aria-busy={busy || undefined}>
      <div className="lz-plan-head">
        <IconButton icon="back" label={words.earlier} onClick={() => onDateChange(addDays(date, view === 'day' ? -1 : -7))} />
        <Button size="sm" onClick={() => onDateChange(today.date)}>{words.today}</Button>
        <IconButton icon="next" label={words.later} onClick={() => onDateChange(addDays(date, view === 'day' ? 1 : 7))} />
        <h2 id={id} aria-live="polite">{title}</h2>
        {busy ? <Spinner /> : null}
        <SegmentedControl label={words.view} value={view} onChange={onViewChange} items={[{ value: 'day', text: words.day }, { value: 'week', text: words.week }]} />
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a part that scrolls must be reached without a mouse */}
      <section ref={box} className={classes('lz-plan-box', wish !== null && 'lz-plan-busy')} aria-labelledby={id} tabIndex={0}>
        <table className={`lz-plan-${view}`} style={{ '--lz-columns': view === 'day' ? steps.length : 7 }}>
          <thead>
            <tr>
              <th scope="col"><span className="lz-sr">{words.row}</span></th>
              {view === 'day' ? (
                <th scope="col">
                  <span className="lz-sr">{words.time}</span>
                  <div className="lz-plan-hours" aria-hidden="true">{steps.map(at => <bdi key={at} className="lz-num">{clock(at)}</bdi>)}</div>
                </th>
              ) : days.map(day => (
                <th key={day} scope="col" data-day={day} aria-current={day === today.date ? 'date' : undefined}>
                  <button type="button" className="lz-plan-date" onClick={() => { onDateChange(day); onViewChange('day'); }}>{`${say(day, { weekday: 'long' })} `}<bdi className="lz-num">{formatNumber(Number(day.slice(8)), reader)}</bdi></button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const own = takings.filter(one => one.row === row.id);
              const { lanes, laneOf } = lanesOf(own, date, LEAST);
              return (
                <tr key={row.id} data-row={row.id}>
                  <th scope="row">
                    <div>
                      <span><bdi>{row.text}</bdi>{row.detail ? <span className="lz-muted">{row.detail}</span> : null}</span>
                      {onAdd && !readOnly ? <IconButton icon="plus" size="sm" label={words.add.replace('#', row.text)} onClick={() => onAdd({ row: row.id, day: date })} /> : null}
                    </div>
                  </th>
                  {view === 'day' ? (
                    <td className="lz-plan-ground" style={{ '--lz-height': lanes, '--lz-min': `${isOff(date) ? 100 : part(work.from)}%`, '--lz-value': `${isOff(date) ? 100 : part(work.to)}%` }}>
                      <ol className="lz-plan-track">
                        {own.map(one => item(one, place(one, laneOf.get(one.key)!)))}
                        {wish?.row === row.id ? <li className="lz-plan-wish" aria-hidden="true" style={place(wish, wish.row === takings.find(one => one.key === wish.key)?.row ? laneOf.get(wish.key) ?? 0 : 0)}>{ghost(wish)}</li> : null}
                        {date === today.date && minutesOf(today.time) >= hours.from && minutesOf(today.time) < hours.to ? <li className="lz-plan-now" aria-hidden="true" style={{ '--lz-min': `${part(today.time)}%` }} /> : null}
                      </ol>
                    </td>
                  ) : days.map(day => {
                    const list = own.filter(one => day >= one.day && daysBetween(one.day, day) * FULL_DAY < Math.max(one.to, 1));
                    return (
                      <td key={day} className={classes(isOff(day) && 'lz-plan-off')}>
                        <ol>
                          {list.map(one => item(one))}
                          {wish?.row === row.id && wish.day === day ? <li className="lz-plan-wish" aria-hidden="true">{ghost(wish)}</li> : null}
                        </ol>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <output className="lz-muted">{formatCount(new Set(takings.map(one => one.key)).size, eventCount, reader)}</output>
    </section>
  );
}
