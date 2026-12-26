/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { announce, MenuButton, useReader } from '../index';
import { fill, useWords } from './words';

export interface GroupingBarProps {
  /** The columns that rows can be grouped by. */
  columns: readonly { id: string; title: string }[];
  /** The ids of the columns, the outer group first. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  max?: number | undefined;
  /** `false` when the headers of the list cannot be dragged. The bar then speaks of the menu only. */
  canDrop?: boolean | undefined;
}
const TYPE = 'application/x-lozema-column';

/** Makes the header of a column something that can be dropped on the `GroupingBar`: `<th {...columnDrag('status')}>`. */
export const columnDrag = (id: string) => ({
  draggable: true,
  onDragStart: (event: DragEvent<HTMLElement>) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(TYPE, id);
  },
});

/** The columns that a list is grouped by. Chosen from a menu, or dragged from the header. */
export function GroupingBar({ columns, value, onChange, max = 3, canDrop = true }: GroupingBarProps) {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [isOver, setOver] = useState(false);
  const groups = value.flatMap(one => columns.find(column => column.id === one) ?? []);
  const left = columns.filter(column => !value.includes(column.id));
  const isFull = groups.length >= max;
  /* The button that was used may be gone or in another place. */
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    if (wanted.current === null) return;
    const chip = [...(root.current?.querySelectorAll<HTMLElement>('[data-group]') ?? [])].find(one => one.dataset['group'] === wanted.current);
    (chip?.querySelector('button') ?? root.current?.querySelector<HTMLElement>('.lz-grouping-add button') ?? root.current?.querySelector('button'))?.focus();
    wanted.current = null;
  });
  const change = (next: string[], focus: string) => {
    wanted.current = focus;
    announce(next.length ? fill(words.grouped, next.map(one => columns.find(column => column.id === one)?.title ?? one).join(reader.language === 'ar' ? '، ' : ', ')) : words.ungrouped);
    onChange(next);
  };
  const place = (column: string, at: number) => {
    const others = groups.map(group => group.id).filter(one => one !== column);
    if (!columns.some(one => one.id === column) || others.length >= max) return;
    change([...others.slice(0, at), column, ...others.slice(at)], column);
  };
  const drop = (event: DragEvent<HTMLElement>, at: number) => {
    event.preventDefault();
    event.stopPropagation();
    setOver(false);
    place(event.dataTransfer.getData(TYPE), at);
  };
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-interactions -- a fieldset cannot lay out its legend in one row with the buttons, and dragging is extra to the menus
    <div ref={root} role="group" aria-labelledby={id} className={isOver ? 'lz-grouping lz-grouping-over' : 'lz-grouping'}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes(TYPE)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => drop(event, groups.length)}
    >
      <strong id={id}>{words.groupBy}</strong>
      {groups.length ? (
        <ol>
          {groups.map((group, at) => (
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dragging is extra to the menu
            <li key={group.id} data-group={group.id} {...columnDrag(group.id)} onDrop={event => drop(event, at)}>
              <MenuButton size="sm" label={group.title} items={[
                ...(at ? [{ text: words.earlier, icon: 'back' as const, onSelect: () => place(group.id, at - 1) }] : []),
                ...(at < groups.length - 1 ? [{ text: words.later, icon: 'next' as const, onSelect: () => place(group.id, at + 1) }] : []),
                { text: words.ungroup, icon: 'x', onSelect: () => change(groups.map(one => one.id).filter(one => one !== group.id), '') },
              ]} />
            </li>
          ))}
        </ol>
      ) : null}
      {isFull ? <span className="lz-muted">{fill(words.groupFull, formatNumber(max, reader))}</span> : left.length ? <span className="lz-grouping-add"><MenuButton size="sm" variant="quiet" icon="plus" label={words.addGroup} items={left.map(column => ({ text: column.title, onSelect: () => place(column.id, groups.length) }))} /></span> : null}
      {groups.length || !canDrop ? null : <span className="lz-muted">{words.dropGroup}</span>}
    </div>
  );
}
