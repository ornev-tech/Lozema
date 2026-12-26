/** @jsxImportSource react */
import { arrowStep, formatCount, formatNumber, isRtl } from '@lozema/core';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { announce, Button, Callout, EmptyState, Icon, IconButton, MenuButton, StatusDot, useReader, useTexts, type MenuEntry } from '../index';
import { KanbanCard, KanbanTitle, type CardActs } from './KanbanCard';
import { dragCards } from './drag';
import { isSame, keyOf, moveTo, spotsOf, type KanbanColumn, type KanbanFolded, type KanbanLane, type KanbanMove, type KanbanPlace, type KanbanSpot } from './places';
import { cardCount, useSay } from './words';

export interface KanbanProps<Item> {
  /** What the board shows: "Purchase orders". */
  label: string;
  columns: readonly KanbanColumn[];
  /** Rows across the columns. Leave them out for a board without lanes. */
  lanes?: readonly KanbanLane[] | undefined;
  /** The cards. Those of one place stand in the order of this list. */
  items: readonly Item[];
  /** Unique among all cards. */
  itemId: (item: Item) => string;
  itemTitle: (item: Item) => string;
  /** The ids of its column and its lane. */
  itemPlace: (item: Item) => { column: string; lane?: string | undefined };
  /** Makes the title a link. Links that open in the page keep their click handler on a parent. */
  itemHref?: ((item: Item) => string | undefined) | undefined;
  /** Makes the title a button. */
  onOpen?: ((item: Item) => void) | undefined;
  /** Above the title, beside the menu: a number, a mark. Keep this function the same between two renders, or all cards are drawn anew. */
  above?: ((item: Item) => ReactNode) | undefined;
  /** Below the title. Keep this function the same too. */
  below?: ((item: Item) => ReactNode) | undefined;
  /** A move that somebody made. The card moves when `items` say so: at once, or when the server has agreed. Without this nothing moves. */
  onMove?: ((item: Item, move: KanbanMove) => void) | undefined;
  /** Whether a card may leave its place at all. */
  canMove?: ((item: Item) => boolean) | undefined;
  /** Whether a card may go to another column or lane. */
  canMoveTo?: ((item: Item, to: KanbanSpot) => boolean) | undefined;
  /** A card was dropped where it may not go. Without this the board says so itself. */
  onRefused?: ((item: Item, to: KanbanPlace) => void) | undefined;
  /** Offers another title, in the menu and with F2. */
  onRename?: ((item: Item, title: string) => void) | undefined;
  /** Offers a field for a new card at the head of each place. Return false when the card was not added, and its title stays in the field. */
  onAdd?: ((title: string, to: KanbanSpot) => Promise<boolean> | boolean) | undefined;
  /** The longest title. */
  maxTitle?: number | undefined;
  /** More entries for the menu of a card. */
  itemMenu?: ((item: Item) => readonly MenuEntry[]) | undefined;
  columnMenu?: ((column: KanbanColumn) => readonly MenuEntry[]) | undefined;
  /** How many cards stand in a place in all, when only some are loaded. */
  countAt?: ((spot: KanbanSpot) => number) | undefined;
  /** Loads the next cards of a place. A button offers it wherever `countAt` is more than what is there, and waits for the promise. */
  onMore?: ((spot: KanbanSpot) => Promise<void>) | undefined;
  /** What is folded. Without it the board keeps it itself. */
  folded?: KanbanFolded | undefined;
  onFoldedChange?: ((folded: KanbanFolded) => void) | undefined;
  /** Runs when a card is taken and when it is let go. Keep the cards as they are between the two. */
  onDragChange?: ((isDragging: boolean) => void) | undefined;
  /** The cards are on their way. */
  busy?: boolean | undefined;
  /** The cards could not be read, and why. */
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
  /** In place of the cards when there are none at all. */
  empty?: ReactNode;
  /** The level of the headings of the columns. Lanes come one below. */
  level?: 2 | 3 | 4 | undefined;
}

const NO_LANES: readonly KanbanLane[] = [{ id: '', title: '' }];
const NOTHING_FOLDED: KanbanFolded = { columns: [], lanes: [] };
const LONGEST_TITLE = 300;
const toggled = (list: readonly string[], id: string) => (list.includes(id) ? list.filter(one => one !== id) : [...list, id]);
const isFull = ({ isStrict, limit }: KanbanColumn, used: number) => Boolean(isStrict) && limit !== undefined && used >= limit;

/** What the head of a column says about its limit, in words and not only with a color. */
function Limit({ used, most }: { used: number; most: number }) {
  const say = useSay();
  const reader = useReader();
  const level = used > most ? 'overLimit' : used === most ? 'atLimit' : 'limit';
  const [now, end] = [formatNumber(used, reader), formatNumber(most, reader)];
  const words = say(level, now, end);
  return <span className="lz-kanban-limit" data-level={level === 'limit' ? undefined : level} title={words}><span className="lz-sr">{words}</span><span aria-hidden="true" className="lz-num" dir="ltr">{now}/{end}</span></span>;
}

/** A field at the head of a place. It stays open for the next card. */
function NewCard({ name, maxLength, onAdd, onClose }: { name: string; maxLength: number; onAdd: (title: string) => Promise<boolean> | boolean; onClose: () => void }) {
  const say = useSay();
  const [title, setTitle] = useState('');
  const [isBusy, setBusy] = useState(false);
  const add = async () => {
    if (isBusy) return;
    if (!title.trim()) { onClose(); return; }
    setBusy(true);
    try {
      if (await onAdd(title.trim())) setTitle('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <li>
      <KanbanTitle label={say('addTo', name)} placeholder={say('addHint')} value={title} maxLength={maxLength} readOnly={isBusy} onChange={setTitle} onBlur={() => { if (!title.trim()) onClose(); }} onEnter={() => void add()} onEscape={onClose} />
    </li>
  );
}

/**
 * Cards in columns, for any kind of record. The page holds the cards and answers `onMove`; the board knows only ids, titles and places.
 * Whatever goes with a pointer also goes with the menu of a card, and with Alt and the arrow keys.
 */
export function Kanban<Item>(props: KanbanProps<Item>) {
  const { label, columns, items, itemId, itemTitle, itemPlace, itemHref, onOpen, above, below, onMove, canMove, canMoveTo, onRefused, onRename, onAdd, maxTitle = LONGEST_TITLE, itemMenu, columnMenu, countAt, onMore, onFoldedChange, onDragChange, busy = false, error, onRetry, empty, level = 2 } = props;
  const lanes = props.lanes ?? NO_LANES;
  const hasLanes = props.lanes !== undefined;
  const say = useSay();
  const reader = useReader();
  const texts = useTexts();
  const number = (value: number) => formatNumber(value, reader);
  const [Heading, LaneHeading] = [`h${level}` as 'h2', `h${level + 1}` as 'h3'];

  const root = useRef<HTMLElement>(null);
  const [ownFolded, setOwnFolded] = useState(NOTHING_FOLDED);
  const folded = props.folded ?? ownFolded;
  const [drag, setDrag] = useState<{ id: string; over: KanbanPlace | null; closed: ReadonlySet<string> } | null>(null);
  const [adding, setAdding] = useState<KanbanSpot | null>(null);
  const [naming, setNaming] = useState<string | null>(null);

  const cards = useMemo(() => new Map(items.map(item => [itemId(item), item])), [items, itemId]);
  const spots = useMemo(() => spotsOf(items.map(item => { const { column, lane = '' } = itemPlace(item); return { id: itemId(item), column, lane: hasLanes ? lane : '' }; })), [items, itemId, itemPlace, hasLanes]);
  const total = (spot: KanbanSpot) => Math.max(countAt?.(spot) ?? 0, spots.at(spot).length);
  const inColumn = ({ id, count }: KanbanColumn) => count ?? lanes.reduce((sum, lane) => sum + total({ column: id, lane: lane.id }), 0);
  const usedIn = (column: KanbanColumn) => column.used ?? inColumn(column);
  const nameOf = ({ column, lane }: KanbanSpot) => {
    const [first, second] = [columns.find(one => one.id === column)?.title ?? '', lanes.find(one => one.id === lane)?.title];
    return second ? say('inLane', first, second) : first;
  };

  /** The card that gets the focus back once it is drawn in its new place. */
  const focused = useRef<string | null>(null);
  /** The card that was moved with the keys. When it goes back, it is drawn anew in its old place, and the focus follows it there too. */
  const carried = useRef<string | null>(null);
  /** Where more cards were asked for, and how many stood there. The first new one gets the focus, because the button may be gone. */
  const awaited = useRef<{ spot: KanbanSpot; known: number } | null>(null);
  /** The question that was answered last. React draws it together with the new cards. A timer is no measure for that: in Safari it runs before they are drawn. */
  const [answered, setAnswered] = useState<typeof awaited.current>(null);
  useLayoutEffect(() => {
    const more = awaited.current;
    const first = more ? spots.at(more.spot)[more.known] : undefined;
    if (first !== undefined) { focused.current = first; awaited.current = null; }
    const id = focused.current ?? (document.activeElement === document.body ? carried.current : null);
    if (id === null) return;
    const card = [...root.current!.querySelectorAll<HTMLElement>('[data-card]')].find(one => one.dataset['card'] === id);
    /* In a folded column or lane no card is drawn. Its head stands for it. */
    const place = spots.of(id);
    const target = card?.querySelector<HTMLElement>('[data-grip]') ?? card?.querySelector<HTMLElement>('button')
      ?? (place ? [...root.current!.querySelectorAll<HTMLElement>('[data-fold]')].find(one => one.dataset['fold'] === (folded.lanes.includes(place.lane) ? `lane ${place.lane}` : `column ${place.column}`)) : undefined);
    if (!target) return;
    focused.current = null;
    target.focus();
    (card ?? target).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  /* The cards had their chance above. What comes later by another way takes no focus. */
  useEffect(() => { if (awaited.current === answered) awaited.current = null; }, [answered]);

  const fold = (kind: keyof KanbanFolded, id: string) => {
    const next = { ...folded, [kind]: toggled(folded[kind], id) };
    setOwnFolded(next);
    onFoldedChange?.(next);
  };
  const mayMove = (id: string) => { const item = cards.get(id); return Boolean(onMove) && item !== undefined && (canMove?.(item) ?? true); };
  const mayGo = (id: string, to: KanbanSpot) => {
    const from = spots.of(id)!;
    if (isSame(from, to)) return true;
    const column = columns.find(one => one.id === to.column);
    return column !== undefined && (from.column === to.column || !isFull(column, usedIn(column))) && (canMoveTo?.(cards.get(id)!, to) ?? true);
  };
  const go = (id: string, to: KanbanPlace) => {
    const item = cards.get(id)!;
    if (!mayGo(id, to)) {
      if (onRefused) onRefused(item, to);
      else announce(say('refused', itemTitle(item), nameOf(to)), true);
      return;
    }
    const move = moveTo(spots, id, to);
    if (!move) return;
    onMove!(item, move);
    const place = say('position', number(move.to.index + 1), number(total(to) + (isSame(move.from, to) ? 0 : 1)));
    announce(say('inLane', say('moved', itemTitle(item), nameOf(to)), place));
  };
  const byKeys = (id: string, to: KanbanPlace) => { focused.current = id; carried.current = id; go(id, to); };

  const listener = useEffectEvent((what: 'start' | 'over' | 'end', id: string | null, place: KanbanPlace | null) => {
    if (what === 'start') {
      onDragChange?.(true);
      /* Where it cannot go is marked while it is held. */
      const closed = columns.flatMap(column => lanes.map(lane => ({ column: column.id, lane: lane.id }))).filter(spot => !mayGo(id!, spot));
      setDrag({ id: id!, over: null, closed: new Set(closed.map(keyOf)) });
    } else if (what === 'over') setDrag(now => now && { ...now, over: place });
    else {
      if (drag && place && cards.has(drag.id)) go(drag.id, place);
      setDrag(null);
      onDragChange?.(false);
    }
  });
  const mayDrag = useEffectEvent(mayMove);
  useEffect(() => dragCards(root.current!, { mayDrag: id => mayDrag(id), onStart: id => listener('start', id, null), onOver: place => listener('over', null, place), onEnd: place => listener('end', null, place) }), []);

  const moves = (id: string): MenuEntry[] => {
    const from = spots.of(id);
    if (!from || !mayMove(id)) return [];
    const last = spots.at(from).length - 1;
    const step = (by: -1 | 1) => () => byKeys(id, { ...from, index: from.index + by });
    const others = lanes.filter(lane => lane.id !== from.lane).map(lane => ({ lane, to: { column: from.column, lane: lane.id, index: 0 } }));
    return [
      { text: say('moveTo'), icon: 'arrow', items: columns.filter(one => one.id !== from.column).map(({ id: column, title }) => { const to = { column, lane: from.lane, index: 0 }; return { text: title, disabled: !mayGo(id, to), onSelect: () => byKeys(id, to) }; }) },
      ...(others.some(({ to }) => mayGo(id, to)) ? [{ text: say('moveToLane'), icon: 'list' as const, items: others.map(({ lane, to }) => ({ text: lane.title, disabled: !mayGo(id, to), onSelect: () => byKeys(id, to) })) }] : []),
      { text: say('up'), icon: 'up', shortcut: 'Alt ↑', disabled: from.index === 0, onSelect: step(-1) },
      { text: say('down'), icon: 'down', shortcut: 'Alt ↓', disabled: from.index >= last, onSelect: step(1) },
    ];
  };
  const menu = (id: string): MenuEntry[] => {
    const item = cards.get(id);
    if (item === undefined) return [];
    const own = [...moves(id), ...(onRename && (canMove?.(item) ?? true) ? [{ text: say('rename'), icon: 'edit' as const, shortcut: 'F2', onSelect: () => setNaming(id) }] : [])];
    const rest = itemMenu?.(item) ?? [];
    return [...own, ...(own.length && rest.length ? ['separator' as const] : []), ...rest];
  };
  const onKey = (id: string, event: KeyboardEvent) => {
    const item = cards.get(id);
    if (item === undefined) return;
    if (event.key === 'F2' && onRename && (canMove?.(item) ?? true)) { event.preventDefault(); setNaming(id); return; }
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !mayMove(id)) return;
    const from = spots.of(id)!;
    const across = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!across && !down) return;
    /* Also at the end of the row, where the browser would otherwise leave the page. */
    event.preventDefault();
    event.stopPropagation();
    if (down) {
      const index = from.index + down;
      if (index >= 0 && index < spots.at(from).length) byKeys(id, { ...from, index });
      return;
    }
    const at = columns.findIndex(one => one.id === from.column);
    const next = (across > 0 ? columns.slice(at + 1) : columns.slice(0, Math.max(at, 0)).toReversed()).find(one => mayGo(id, { column: one.id, lane: from.lane }));
    if (next) byKeys(id, { column: next.id, lane: from.lane, index: Math.min(from.index, spots.at({ column: next.id, lane: from.lane }).length) });
    else announce(say('noColumn'));
  };
  const onName = (id: string, title: string | null) => {
    setNaming(null);
    focused.current = id;
    const item = cards.get(id);
    if (title && item !== undefined) onRename!(item, title);
  };
  const open = (id: string) => { const item = cards.get(id); if (item !== undefined) onOpen!(item); };

  /* What a card calls never changes, so a card is drawn anew only when it is another one. */
  const latest = useRef<CardActs>({ menu, onKey, onName, onOpen: open });
  useLayoutEffect(() => { latest.current = { menu, onKey, onName, onOpen: open }; });
  const [acts] = useState<CardActs>(() => ({ menu: id => latest.current.menu(id), onKey: (id, event) => latest.current.onKey(id, event), onName: (id, title) => latest.current.onName(id, title), onOpen: id => latest.current.onOpen(id) }));

  const load = async (spot: KanbanSpot) => {
    const asked = { spot, known: spots.at(spot).length };
    awaited.current = asked;
    try {
      await onMore!(spot);
    } finally {
      setAnswered(asked);
    }
  };

  const cardsAt = (spot: KanbanSpot): ReactNode[] => {
    const ids = spots.at(spot);
    const all: ReactNode[] = ids.map(id => {
      const item = cards.get(id)!;
      const isFree = mayMove(id);
      return (
        <KanbanCard key={id} id={id} item={item} title={itemTitle(item)} href={itemHref?.(item)} actionsLabel={texts.actionsFor} hasMenu={isFree || Boolean(onRename && (canMove?.(item) ?? true)) || Boolean(itemMenu?.(item).length)} canOpen={onOpen !== undefined}
          isFree={isFree} isMoving={drag?.id === id} isNaming={naming === id} renameLabel={say('rename')} maxLength={maxTitle} above={above as ((item: unknown) => ReactNode) | undefined} below={below as ((item: unknown) => ReactNode) | undefined} acts={acts} />
      );
    });
    if (!drag || !isSame(drag.over, spot) || drag.closed.has(keyOf(spot))) return all;
    const next = ids.filter(id => id !== drag.id)[drag.over!.index];
    return all.toSpliced(next === undefined ? all.length : ids.indexOf(next), 0, <li key=" drop" className="lz-kanban-drop" aria-hidden="true" />);
  };

  const cell = (column: KanbanColumn, lane: KanbanLane) => {
    const spot = { column: column.id, lane: lane.id };
    const name = nameOf(spot);
    const count = total(spot);
    const isNarrow = folded.columns.includes(column.id);
    const list = isNarrow ? [] : cardsAt(spot);
    const left = count - spots.at(spot).length;
    return (
      <section key={column.id} className="lz-kanban-cell" aria-label={busy && !count ? name : say('cell', name, formatCount(count, cardCount, reader))} data-cell="" data-column={column.id} data-lane={lane.id} data-folded={isNarrow || undefined}
        data-over={(isSame(drag?.over, spot) && !drag!.closed.has(keyOf(spot))) || undefined} data-closed={drag?.closed.has(keyOf(spot)) || undefined}>
        {isNarrow ? <span className="lz-num lz-kanban-count" aria-hidden="true">{number(count)}</span> : (
          <>
            {onAdd && !isFull(column, usedIn(column)) ? <Button size="sm" variant="quiet" icon="plus" aria-label={say('addTo', name)} onClick={() => setAdding(spot)}>{say('add')}</Button> : null}
            {isSame(adding, spot) || list.length ? (
              <ul>
                {isSame(adding, spot) ? <NewCard name={name} maxLength={maxTitle} onClose={() => setAdding(null)} onAdd={title => onAdd!(title, spot)} /> : null}
                {list}
              </ul>
            ) : busy ? <div className="lz-skeleton" aria-hidden="true"><span className="lz-bone lz-bone-block" /><span className="lz-bone lz-bone-block" /></div> : hasLanes ? null : <p className="lz-kanban-none">{say('empty')}</p>}
            {left > 0 && onMore ? <Button size="sm" variant="quiet" onClick={() => load(spot)}>{say('more', number(left))}</Button> : null}
          </>
        )}
      </section>
    );
  };

  const isEmpty = !busy && items.length === 0 && empty !== undefined;
  return (
    <section ref={root} className="lz-kanban" aria-label={label} aria-busy={busy || undefined} onPointerDown={() => { carried.current = null; }} data-dragging={drag ? true : undefined}>
      {error ? <Callout tone="danger" title={error} announce actions={onRetry ? <Button size="sm" onClick={onRetry}>{texts.tryAgain}</Button> : undefined} /> : !columns.length ? (busy ? null : empty ?? <EmptyState kind="noData" />) : (
        <>
          <div className="lz-kanban-heads">
            {columns.map(column => {
              const isShut = folded.columns.includes(column.id);
              const more = isShut ? [] : columnMenu?.(column) ?? [];
              const [count, used] = [inColumn(column), usedIn(column)];
              const inWords = formatCount(count, cardCount, reader);
              /* Before the first answer "no cards" would be wrong. */
              const isKnown = !busy || count > 0 || column.count !== undefined;
              return (
                <header key={column.id} className="lz-kanban-head" data-folded={isShut || undefined}>
                  <IconButton size="sm" icon="down" aria-expanded={!isShut} data-fold={`column ${column.id}`} label={say(isShut ? 'unfold' : 'fold', column.title)} onClick={() => fold('columns', column.id)} />
                  <Heading>{column.tone ? <StatusDot tone={column.tone}><bdi>{column.title}</bdi></StatusDot> : <bdi>{column.title}</bdi>}</Heading>
                  {column.limit === undefined || !isKnown ? null : <Limit used={used} most={column.limit} />}
                  {!isKnown || (column.limit !== undefined && used === count) ? null : <span className="lz-num lz-kanban-count" title={inWords}><span className="lz-sr">{inWords}</span><span aria-hidden="true">{number(count)}</span></span>}
                  {more.length ? <MenuButton size="sm" variant="quiet" icon="more" iconOnly label={say('columnMenu', column.title)} items={more} /> : null}
                </header>
              );
            })}
          </div>
          {isEmpty ? <div className="lz-kanban-empty">{empty}</div> : lanes.map(lane => {
            const isShut = hasLanes && folded.lanes.includes(lane.id);
            const row = isShut ? null : <div className="lz-kanban-row">{columns.map(column => cell(column, lane))}</div>;
            return hasLanes ? (
              <section key={lane.id} className="lz-kanban-lane" aria-label={lane.title}>
                <LaneHeading>
                  <button type="button" aria-expanded={!isShut} data-fold={`lane ${lane.id}`} onClick={() => fold('lanes', lane.id)}>
                    <Icon name="down" /><bdi>{lane.title}</bdi> <span className="lz-num lz-kanban-count">{number(lane.count ?? columns.reduce((sum, column) => sum + total({ column: column.id, lane: lane.id }), 0))}</span>
                  </button>
                </LaneHeading>
                {row}
              </section>
            ) : <div key="all">{row}</div>;
          })}
        </>
      )}
    </section>
  );
}
