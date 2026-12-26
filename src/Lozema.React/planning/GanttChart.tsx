/** @jsxImportSource react */
import { arrowStep, daysBetween, formatDate, formatNumber, formatPercent, fromMoment, isRtl } from '@lozema/core';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { announce, EmptyState, Icon, MenuButton, SegmentedControl, Skeleton, useDateSettings, useReader, type MenuEntry } from '../index';
import { classes } from '../shared/styles';
import { pullIn, type Pulled } from './pull';
import { columnsOf, DAY_WIDTH, linesOf, pathOf, rangeOf, shiftedDays, STEPS, type GanttChange, type GanttScale, type GanttTask, type Line } from './tasks';
import { useWords } from './words';

export interface GanttChartProps {
  /** What is planned, such as "Opening the new branch". */
  label: string;
  /** In the order in which they show. Those with a `parent` stand below it. */
  tasks: readonly GanttTask[];
  /** A task was given other dates. Give it back with them, or leave it as it was. The tasks after it are not moved: a line in red shows where that is needed. */
  onChange?: ((change: GanttChange) => void) | undefined;
  scale?: GanttScale | undefined;
  /** Shows the choice of the scale. */
  onScaleChange?: ((scale: GanttScale) => void) | undefined;
  /** Weekdays on which nobody works, from 0 for Sunday. They are only drawn, and still count. */
  daysOff?: readonly number[] | undefined;
  /** Everything can be read and nothing moved. Without `onChange` it is so too. */
  readOnly?: boolean | undefined;
  loading?: boolean | undefined;
  /** Said when there are no tasks. */
  empty?: string | undefined;
}

type Part = 'all' | 'start' | 'end';
interface Taken {
  line: Line;
  part: Part;
  sign: 1 | -1;
}
/** The arrows are drawn as if a line were so high. The style sheet stretches them to the real height, which follows the size of the text. */
const ROW = 40;
const SCALES = ['days', 'weeks', 'months'] as const;

/** Tasks over time, with levels, progress and what waits for what. In a narrow place it is a list with dates. */
export function GanttChart({ label, tasks, onChange, scale = 'weeks', onScaleChange, daysOff = [], readOnly = false, loading = false, empty }: GanttChartProps): ReactNode {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const { weekStart = 0, now, timeZone } = useDateSettings();
  const [present] = useState(() => new Date().toISOString());
  const today = fromMoment(now ?? present, timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone).date;
  const box = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string>();
  const [wish, setWish] = useState<GanttChange | null>(null);
  const lines = linesOf(tasks, closed);
  const width = DAY_WIDTH[scale];
  const canMove = !readOnly && onChange !== undefined;
  const mayMove = (line: Line) => canMove && !line.task.fixed && !line.hasMore;
  const date = (day: string) => formatDate(day, reader);
  const span = ({ start, end }: { start: string; end: string }) => (start === end ? date(start) : `${date(start)} – ${date(end)}`);

  const wantsFocus = useRef(false);
  useLayoutEffect(() => {
    if (!wantsFocus.current) return;
    wantsFocus.current = false;
    box.current?.querySelector<HTMLElement>('tr[tabindex="0"]')?.focus();
  });
  const change = (line: Line, next: { start: string; end: string }) => {
    if (next.start === line.start && next.end === line.end) return;
    onChange?.({ id: line.task.id, ...next });
    announce(`${line.task.text}: ${span(next)}`);
  };
  const moveBy = (line: Line, days: number, part: Part = 'all') => change(line, line.task.milestone && part !== 'all' ? line : shiftedDays(line, days, part));
  const toggle = (key: string) => {
    const next = new Set(closed);
    if (!next.delete(key)) next.add(key);
    setClosed(next);
  };

  const take = useEffectEvent((target: Element): Taken | null => {
    const bar = target.closest<HTMLElement>('[data-bar]');
    const line = bar && lines.find(one => one.task.id === bar.dataset['bar']);
    return line && mayMove(line) ? { line, part: line.task.milestone ? 'all' : ((target.closest<HTMLElement>('[data-end]')?.dataset['end'] ?? 'all') as Part), sign: isRtl(bar) ? -1 : 1 } : null;
  });
  const last = useRef<GanttChange | null>(null);
  const pulled = useEffectEvent(({ line, part, sign }: Taken, { dx }: Pulled) => {
    last.current = { id: line.task.id, ...shiftedDays(line, Math.round((sign * dx) / width), part) };
    setWish(last.current);
  });
  const ended = useEffectEvent(({ line }: Taken, isDropped: boolean) => {
    const { current } = last;
    last.current = null;
    setWish(null);
    if (!isDropped) announce(words.undone.replace('#', line.task.text));
    else if (current) change(line, { start: current.start, end: current.end });
  });
  const isShown = !loading && lines.length > 0;
  useEffect(() => (isShown && canMove && box.current ? pullIn<Taken>(box.current, { take: target => take(target), onPull: (taken, by) => pulled(taken, by), onEnd: (taken, isDropped) => ended(taken, isDropped) }) : undefined), [isShown, canMove]);

  if (loading) return <Skeleton shape="list" />;
  if (!lines.length) return <EmptyState kind="noData" title={empty ?? words.noTasks} />;

  const range = rangeOf(lines, scale, weekStart);
  const x = (day: string) => daysBetween(range.from, day) * width;
  const total = (daysBetween(range.from, range.to) + 1) * width;
  const locale = `${reader.language === 'ar' ? 'ar' : 'en-GB'}-u-ca-gregory-nu-${reader.digits ?? 'latn'}`;
  const named = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00Z`));
  const titleOf = (day: string, step: 'day' | 'week' | 'month' | 'year') => (step === 'year' ? named(day, { year: 'numeric' }) : step === 'month' ? named(day, scale === 'months' ? { month: 'short' } : { month: 'long', year: 'numeric' }) : formatNumber(Number(day.slice(8)), reader));
  const [upper, lower] = STEPS[scale];
  const names = new Map(tasks.map(task => [task.id, task.text]));
  const at = new Map(lines.map((line, index) => [line.task.id, index]));
  const current = active !== undefined && at.has(active) ? active : lines[0]!.task.id;
  const shown = (line: Line) => (wish?.id === line.task.id ? wish : line);
  const off = scale === 'months' ? [] : columnsOf(range, 'day', weekStart).filter(({ day }) => daysOff.includes(new Date(`${day}T00:00Z`).getUTCDay()));
  const links = lines.flatMap((line, index) => (line.task.after ?? []).flatMap(before => {
    const from = at.get(before);
    if (from === undefined) return [];
    const [a, b] = [shown(lines[from]!), shown(line)];
    const isMark = (one: Line) => (one.task.milestone ? width / 2 - 8 : 0);
    return [{ key: `${before} ${line.task.id}`, isWrong: a.end >= b.start && !(line.task.milestone && a.end === b.start), path: pathOf({ x: x(a.end) + width - isMark(lines[from]!), y: from * ROW + ROW / 2 }, { x: x(b.start) + isMark(line), y: index * ROW + ROW / 2 }, ROW) }];
  }));

  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, line: Line, index: number) => {
    if (event.ctrlKey || event.metaKey || (event.target as Element).closest('[role=menu]')) return;
    const sideways = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (event.altKey) {
      if (!sideways || !mayMove(line)) return;
      event.preventDefault();
      moveBy(line, sideways, event.shiftKey ? 'end' : 'all');
      return;
    }
    const to = event.key === 'ArrowDown' ? index + 1 : event.key === 'ArrowUp' ? index - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? lines.length - 1 : null;
    if (to !== null) {
      event.preventDefault();
      wantsFocus.current = true;
      setActive(lines[Math.max(0, Math.min(lines.length - 1, to))]!.task.id);
    } else if (sideways && line.hasMore && (sideways > 0) === closed.has(line.task.id)) {
      event.preventDefault();
      toggle(line.task.id);
    } else if (sideways < 0 && line.task.parent !== undefined && at.has(line.task.parent)) {
      event.preventDefault();
      wantsFocus.current = true;
      setActive(line.task.parent);
    }
  };
  const menuOf = (line: Line): MenuEntry[] => [
    { text: words.dayEarlier, icon: 'back', onSelect: () => moveBy(line, -1) },
    { text: words.dayLater, icon: 'next', onSelect: () => moveBy(line, 1) },
    ...(line.task.milestone ? [] : [
      { text: words.dayLonger, icon: 'plus' as const, onSelect: () => moveBy(line, 1, 'end') },
      { text: words.dayShorter, icon: 'arrow' as const, disabled: line.start === line.end, onSelect: () => moveBy(line, -1, 'end') },
    ]),
  ];
  return (
    <section className="lz-gantt" aria-labelledby={id}>
      <div className="lz-plan-head">
        <h2 id={id}>{label}</h2>
        {onScaleChange ? <SegmentedControl label={words.scale} value={scale} onChange={onScaleChange} items={SCALES.map(value => ({ value, text: words[value] }))} /> : null}
      </div>
      <div ref={box} className={classes('lz-gantt-box', wish !== null && 'lz-plan-busy')} style={{ '--lz-width': `${total}px` }}>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the pattern for rows with levels: a table whose rows open */}
        <table role="treegrid" aria-labelledby={id} aria-readonly={!canMove}>
          <thead>
            <tr>
              <th scope="col">{words.task}</th>
              <th scope="col" className="lz-gantt-dates"><div>{words.dates}</div></th>
              <td className="lz-gantt-time" aria-hidden="true">
                {[upper, lower].map(step => <div key={step}>{columnsOf(range, step, weekStart).map(({ day, days }) => <span key={day} style={{ '--lz-width': `${days * width}px` }}>{days * width < 18 ? '' : titleOf(day, step)}</span>)}</div>)}
              </td>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const { task, hasMore, level, progress, tooEarly } = line;
              const { start, end } = shown(line);
              const isOpen = !closed.has(task.id);
              const waits = (task.after ?? []).flatMap(before => names.get(before) ?? []);
              const notes = [task.milestone ? words.milestone : formatPercent(progress / 100, reader), tooEarly.length ? words.tooEarly.replace('#', tooEarly.join('، ')) : waits.length ? words.follows.replace('#', waits.join('، ')) : ''].filter(Boolean);
              const stop = task.id === current ? 0 : -1;
              return (
                <tr key={task.id} aria-level={level} aria-expanded={hasMore ? isOpen : undefined} tabIndex={stop} aria-keyshortcuts={mayMove(line) ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined} onFocus={() => setActive(task.id)} onKeyDown={event => onKeyDown(event, line, index)}>
                  <th scope="row" style={{ '--lz-value': level - 1 }}>
                    <div>
                      {hasMore ? <button type="button" className="lz-gantt-fold" tabIndex={-1} aria-label={(isOpen ? words.close : words.show).replace('#', task.text)} onClick={() => toggle(task.id)}><Icon name={isOpen ? 'down' : 'next'} /></button> : <span className="lz-gantt-fold" />}
                      <span className="lz-gantt-name" title={task.text}>{task.href ? <a href={task.href} tabIndex={stop}><bdi>{task.text}</bdi></a> : <bdi>{task.text}</bdi>}</span>
                      {tooEarly.length ? <span className="lz-gantt-wrong"><Icon name="alert" /></span> : null}
                      {mayMove(line) ? <MenuButton icon="calendar" iconOnly variant="quiet" size="sm" tabIndex={stop} label={words.menu.replace('#', task.text)} items={menuOf(line)} /> : null}
                    </div>
                  </th>
                  {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- its words stand in it: the dates, the progress and what it waits for */}
                  <td className="lz-gantt-dates"><div><bdi className="lz-num">{span({ start, end })}</bdi><span className="lz-muted">{notes.join(' · ')}</span></div></td>
                  <td className="lz-gantt-track" aria-hidden="true">
                    <div
                      data-bar={task.id}
                      title={[task.text, span({ start, end }), ...notes].join('\n')}
                      className={classes('lz-gantt-bar', hasMore && 'lz-gantt-sum', task.milestone && 'lz-gantt-mark', task.tone && task.tone !== 'neutral' && `lz-plan-${task.tone}`, mayMove(line) && 'lz-gantt-free', wish?.id === task.id && 'lz-gantt-wish')}
                      style={{ '--lz-min': `${x(start) + (task.milestone ? width / 2 - 8 : 0)}px`, '--lz-width': task.milestone ? undefined : `${Math.max(8, (daysBetween(start, end) + 1) * width)}px`, '--lz-value': `${progress}%` }}
                    >
                      {task.milestone ? null : <span className="lz-gantt-done" />}
                      {mayMove(line) && !task.milestone ? <><span data-end="start" /><span data-end="end" /></> : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="lz-gantt-marks" aria-hidden="true" style={{ '--lz-height': lines.length }}>
          {off.map(({ day }) => <span key={day} className="lz-gantt-off" style={{ '--lz-min': `${x(day)}px`, '--lz-width': `${width}px` }} />)}
          {today >= range.from && today <= range.to ? <span className="lz-gantt-today" style={{ '--lz-min': `${x(today) + width / 2}px` }} /> : null}
          <svg viewBox={`0 0 ${total} ${lines.length * ROW}`} preserveAspectRatio="none">
            <defs>{['next', 'late'].map(kind => <marker key={kind} id={`${id}-${kind}`} className={kind === 'late' ? 'lz-gantt-late' : undefined} viewBox="0 0 6 6" refX="6" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6z" /></marker>)}</defs>
            {links.map(({ key, isWrong, path }) => <path key={key} d={path} className={classes(isWrong && 'lz-gantt-late')} markerEnd={`url(#${id}-${isWrong ? 'late' : 'next'})`} />)}
          </svg>
        </div>
      </div>
    </section>
  );
}
