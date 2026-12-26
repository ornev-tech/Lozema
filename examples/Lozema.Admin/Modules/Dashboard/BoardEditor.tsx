/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { announce, Button, Callout, MenuButton, Toolbar } from '@lozema/react';
import { stringFormat } from '@serenity-is/corelib';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ask, reader, say } from '../Shared/page.tsx';
import { added, isChanged, moved, PARTS, resized, standardOf, toStore, without, type Board, type PartKey } from './board.ts';

const text = (key: string) => say(`Site.Dashboard.${key}`);
const number = (value: number) => formatNumber(value, reader);
const TYPE = 'application/x-lozema-part';
const SIZES: Record<number, string> = { 1: text('Quarter'), 2: text('Half'), 3: text('ThreeQuarters'), 4: text('FullWidth') };

interface EditorProps { board: Board; onChange: (board: Board) => void; allowed: readonly PartKey[]; nameOf: (key: PartKey) => string; show: (key: PartKey) => ReactNode; onClose: () => void }

/**
 * Adds, moves, resizes and removes the parts of the dashboard, with buttons or by dragging. Each change is saved at once, as on the page of the
 * appearance. Loaded when somebody wants to arrange them.
 */
export default function BoardEditor({ board, onChange, allowed, nameOf, show, onClose }: EditorProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const [dragged, setDragged] = useState<PartKey | null>(null);
  const root = useRef<HTMLDivElement>(null);
  /* A part that moves in the page loses the focus, and the button that was pressed may be at its end now. The button that opened
     the editor is gone too, so at first the focus goes to the tools. */
  const wanted = useRef<{ part: PartKey | null; button: number } | null>({ part: null, button: 0 });
  useEffect(() => {
    if (!wanted.current) return;
    const { part, button } = wanted.current;
    wanted.current = null;
    const buttons = [...(root.current?.querySelectorAll<HTMLButtonElement>(part ? `[data-part="${part}"] [role=toolbar] button` : '.host-board-tools button') ?? [])];
    const isUsable = (one?: HTMLButtonElement) => one !== undefined && !one.disabled && one.getAttribute('aria-disabled') !== 'true';
    (isUsable(buttons[button]) ? buttons[button] : buttons.find(isUsable))?.focus();
  });
  /* One after the other, and only the newest: an earlier arrangement never replaces a later one. */
  const saving = useRef<{ next: Board | null; isBusy: boolean }>({ next: null, isBusy: false });
  const save = async (next: Board) => {
    const line = saving.current;
    line.next = next;
    if (line.isBusy) return;
    line.isBusy = true;
    let error: string | null = null;
    while (line.next) {
      const sent: Board = line.next;
      line.next = null;
      // oxlint-disable-next-line no-await-in-loop -- they must arrive in their order
      error = await ask('Dashboard/SaveBoard', { Parts: toStore(sent, allowed) }).then(() => null, (reason: Error) => reason.message);
    }
    line.isBusy = false;
    setProblem(error);
  };
  const setBoard = (next: Board) => { onChange(next); void save(next); };
  const left = allowed.filter(key => !board.some(part => part.Key === key));
  const place = (key: PartKey, to: number, button = 0) => {
    wanted.current = { part: key, button };
    announce(stringFormat(text('PlaceOf'), nameOf(key), number(to + 1), number(board.length)));
    setBoard(moved(board, key, to));
  };
  return (
    <div ref={root} className="host-fields">
      <div className="host-board-tools">
        <p>{text('ArrangeHelp')}</p>
        {left.length ? <MenuButton icon="plus" label={text('AddPart')} items={left.map(key => ({ text: nameOf(key), onSelect: () => { wanted.current = { part: key, button: 0 }; setBoard(added(board, key)); announce(stringFormat(text('PartAdded'), nameOf(key))); } }))} /> : null}
        <Button disabled={!isChanged(board, standardOf(allowed))} onClick={() => setBoard(standardOf(allowed))}>{text('Standard')}</Button>
        <Button variant="main" onClick={onClose}>{text('StopArranging')}</Button>
      </div>
      {problem ? <Callout tone="danger" title={text('NotSaved')} announce actions={<Button size="sm" onClick={() => void save(board)}>{text('Again')}</Button>}>{problem}</Callout> : null}
      {board.length ? null : <p>{text('EmptyBoard')}</p>}
      <ol className="host-board">
        {board.map(({ Key, Size }, at) => (
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dragging is extra to the buttons
          <li key={Key} data-part={Key} data-size={Size} className={dragged === Key ? 'host-part host-part-moving' : 'host-part'} draggable
            onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData(TYPE, Key); setDragged(Key); }}
            onDragEnd={() => setDragged(null)}
            onDragOver={event => { if (dragged && dragged !== Key) event.preventDefault(); }}
            onDrop={event => { if (dragged && dragged !== Key) { event.preventDefault(); place(dragged, at); setDragged(null); } }}>
            <Toolbar label={nameOf(Key)} items={[
              { label: text('Earlier'), icon: 'back', iconOnly: true, disabled: at === 0, onClick: () => place(Key, at - 1, 0) },
              { label: text('Later'), icon: 'next', iconOnly: true, disabled: at === board.length - 1, onClick: () => place(Key, at + 1, 1) },
              { label: stringFormat(text('WidthOf'), SIZES[Size]), icon: 'columns', iconOnly: true, items: PARTS[Key].toSorted((a, b) => a - b).map(size => ({ text: SIZES[size]!, choice: 'one' as const, checked: size === Size, onSelect: () => setBoard(resized(board, Key, size)) })) },
              { label: text('Remove'), icon: 'x', iconOnly: true, onClick: () => { wanted.current = { part: null, button: 0 }; setBoard(without(board, Key)); announce(stringFormat(text('PartRemoved'), nameOf(Key))); } },
            ]} />
            <div inert>{show(Key)}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
