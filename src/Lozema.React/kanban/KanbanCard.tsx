/** @jsxImportSource react */
import { memo, useState, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import { MenuButton, TextInput, type MenuEntry } from '../index';

export interface CardActs {
  menu: (id: string) => MenuEntry[];
  onKey: (id: string, event: KeyboardEvent) => void;
  /** Null leaves the title as it is. */
  onName: (id: string, title: string | null) => void;
  onOpen: (id: string) => void;
}
interface CardProps {
  id: string;
  item: unknown;
  title: string;
  href: string | undefined;
  canOpen: boolean;
  actionsLabel: string;
  renameLabel: string;
  maxLength: number;
  hasMenu: boolean;
  isFree: boolean;
  isMoving: boolean;
  isNaming: boolean;
  above: ((item: unknown) => ReactNode) | undefined;
  below: ((item: unknown) => ReactNode) | undefined;
  acts: CardActs;
}

const focusOnce = (field: HTMLInputElement | null) => { field?.focus(); };
const stop = (event: SyntheticEvent) => event.stopPropagation();
/** These have a use of their own for the keys. */
const BUSY = 'input, textarea, select, [contenteditable="true"], [role="menu"]';
const KEYS = 'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight';

export function KanbanTitle({ label, onEnter, onEscape, ...rest }: { label: string; placeholder?: string; value: string; maxLength: number; readOnly?: boolean; onChange: (value: string) => void; onBlur: () => void; onEnter: () => void; onEscape: () => void }) {
  return (
    <TextInput {...rest} ref={focusOnce} aria-label={label}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') onEnter();
        else if (event.key === 'Escape') onEscape();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }} />
  );
}

function Naming({ id, title: before, label, maxLength, onName }: { id: string; title: string; label: string; maxLength: number; onName: CardActs['onName'] }) {
  const [title, setTitle] = useState(before);
  const save = () => onName(id, title.trim() && title.trim() !== before ? title.trim() : null);
  return <KanbanTitle label={label} value={title} maxLength={maxLength} onChange={setTitle} onBlur={save} onEnter={save} onEscape={() => onName(id, null)} />;
}

/** Its entries are made when it opens: a card is not drawn anew when only its neighbours move. */
function CardMenu({ id, label, menu }: { id: string; label: string; menu: CardActs['menu'] }) {
  const [items, setItems] = useState<readonly MenuEntry[]>([]);
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- only keeps the events of the menu away from what is around the board
    <span className="lz-kanban-menu" onClick={stop} onDoubleClick={stop}>
      <MenuButton label={label} items={items} icon="more" iconOnly variant="quiet" onOpenChange={isOpen => { if (isOpen) setItems(menu(id)); }} />
    </span>
  );
}

export const KanbanCard = memo(function KanbanCard({ id, item, title, href, canOpen, actionsLabel, renameLabel, maxLength, hasMenu, isFree, isMoving, isNaming, above, below, acts }: CardProps) {
  const grip = { 'data-grip': '', ...(isFree ? { 'aria-keyshortcuts': KEYS } : {}) };
  return (
    <li className="lz-kanban-card" data-card={id} data-moving={isMoving || undefined} data-fixed={isFree ? undefined : true}
      onKeyDownCapture={event => { if (!(event.target as Element).closest(BUSY)) acts.onKey(id, event); }}>
      {hasMenu ? <CardMenu id={id} label={actionsLabel.replace('#', () => title)} menu={acts.menu} /> : null}
      {above?.(item)}
      {isNaming ? <Naming id={id} title={title} label={renameLabel} maxLength={maxLength} onName={acts.onName} /> : (
        <p className="lz-kanban-title">
          {href !== undefined ? <a href={href} {...grip}><bdi>{title}</bdi></a> : canOpen ? <button type="button" {...grip} onClick={() => acts.onOpen(id)}><bdi>{title}</bdi></button> : <bdi>{title}</bdi>}
        </p>
      )}
      {below?.(item)}
    </li>
  );
});
