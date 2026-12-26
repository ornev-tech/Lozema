/** @jsxImportSource react */
import { arrowStep, isRtl, normalize, type AnyIcon, type Side } from '@lozema/core';
import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { Icon } from '../shared/Icon';
import { classes } from '../shared/styles';
import { usePopover, type CloseReason } from '../shared/usePopover';
import { Button, IconButton, type ButtonProps } from './Button';

export interface MenuAction {
  text: string;
  icon?: AnyIcon | undefined;
  /** As shown to the person, such as `Ctrl K`. The page listens for the keys itself. */
  shortcut?: string | undefined;
  danger?: boolean | undefined;
  /** Stays in the list and can be read, but does nothing. */
  disabled?: boolean | undefined;
  /** Opens this address instead of running an action. */
  href?: string | undefined;
  /** Set for options, on or off. */
  checked?: boolean | undefined;
  /** `one` of the options can be on, or `many`. */
  choice?: 'one' | 'many' | undefined;
  /** The language of the text, when it is not that of the page. */
  lang?: string | undefined;
  /** A submenu. */
  items?: readonly MenuEntry[] | undefined;
  onSelect?: (() => void) | undefined;
}
export type MenuEntry = MenuAction | 'separator' | { title: string };

const isAction = (entry: MenuEntry): entry is MenuAction => typeof entry === 'object' && 'text' in entry;
/** Where the focus goes when a menu opens. */
type Start = 'first' | 'last';

const itemsOf = (menu: Element | null) => [...(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];

interface PanelProps {
  id: string;
  label: string;
  items: readonly MenuEntry[];
  anchor: RefObject<HTMLElement | null>;
  start: Start;
  side?: Side | undefined;
  /** The open panels of this menu and its submenus. A press inside one of them is not a press outside. */
  open: Set<HTMLElement>;
  onClose: (reason: CloseReason) => void;
  /** Closes this menu and every menu above it. */
  onDone: (reason: CloseReason) => void;
  isSub?: boolean;
}

export function MenuPanel({ id, label, items, anchor, start, side, open, onClose, onDone, isSub = false }: PanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const subAnchor = useRef<HTMLElement>(null);
  const subId = useId();
  const [sub, setSub] = useState<number | null>(null);
  usePopover({
    panel,
    anchor,
    side,
    isInside: target => [...open].some(other => other.contains(target)),
    onClose: isSub ? onDone : onClose,
    onShown: element => {
      const all = itemsOf(element);
      (start === 'last' ? all.at(-1) : all[0])?.focus();
    },
  });

  const openSub = (index: number, button: HTMLElement) => {
    subAnchor.current = button;
    setSub(index);
  };
  const choose = (event: MouseEvent<HTMLElement>, item: MenuAction, index: number) => {
    if (item.disabled) {
      event.preventDefault();
      return;
    }
    if (item.items) {
      if (sub === index) setSub(null);
      else openSub(index, event.currentTarget);
      return;
    }
    /* The focus is back on the button before the action runs, so a dialog that opens now returns it there. */
    onDone('done');
    item.onSelect?.();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const all = itemsOf(panel.current);
    const at = all.indexOf(event.target as HTMLElement);
    const step = panel.current ? arrowStep(event.key, isRtl(panel.current) ? 'rtl' : 'ltr') : 0;
    const go = (index: number) => all[(index + all.length) % all.length]?.focus();
    if (event.key === 'ArrowDown') go(at + 1);
    else if (event.key === 'ArrowUp') go(at - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(-1);
    else if (event.key === 'Escape' || (step === -1 && isSub)) onClose('escape');
    else if (event.key === 'Tab') {
      /* The key then moves on from the button, as if the menu had never been open. */
      onDone('escape');
      event.stopPropagation();
      return;
    } else if (step === 1) {
      const button = all[at];
      if (button?.getAttribute('aria-haspopup') === 'menu') button.click();
    } else if (step === 0 && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const letter = normalize(event.key);
      [...all.slice(at + 1), ...all.slice(0, at + 1)].find(item => letter !== '' && normalize(item.textContent).startsWith(letter))?.focus();
    } else if (step === 0) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const actions = items.filter(isAction);
  const hasMarks = actions.some(item => item.icon || item.checked !== undefined);
  const subItem = sub === null ? undefined : items[sub];
  return (
    <>
      <div
        ref={element => {
          panel.current = element;
          if (!element) return undefined;
          open.add(element);
          return () => {
            open.delete(element);
          };
        }}
        id={id}
        role="menu"
        aria-label={label}
        tabIndex={-1}
        popover="manual"
        className="lz-pop"
        onKeyDown={onKeyDown}
      >
        {items.map((entry, index) => {
          if (entry === 'separator') return <hr key={`line-${index}`} className="lz-menu-line" />;
          if (!isAction(entry))
            return (
              <div key={`title-${entry.title}`} role="presentation" className="lz-menu-title">
                {entry.title}
              </div>
            );
          const isOption = entry.checked !== undefined;
          const shared = {
            role: isOption ? (entry.choice === 'many' ? 'menuitemcheckbox' : 'menuitemradio') : 'menuitem',
            className: classes('lz-item', entry.danger && 'lz-item-danger'),
            tabIndex: -1,
            'aria-checked': entry.checked,
            'aria-disabled': entry.disabled || undefined,
            onClick: (event: MouseEvent<HTMLElement>) => choose(event, entry, index),
          };
          const mark = entry.icon ?? (entry.checked ? 'check' : undefined);
          const content = (
            <>
              {mark ? <Icon name={mark} /> : hasMarks ? <span className="lz-item-space" /> : null}
              <span lang={entry.lang}>{entry.text}</span>
              {entry.shortcut ? (
                <span className="lz-item-end">
                  <kbd className="lz-key">{entry.shortcut}</kbd>
                </span>
              ) : null}
              {entry.items || (entry.icon && entry.checked) ? (
                <span className="lz-item-end">
                  <Icon name={entry.items ? 'next' : 'check'} />
                </span>
              ) : null}
            </>
          );
          const key = `item-${index}-${entry.text}`;
          return entry.href && !entry.disabled ? (
            <a key={key} {...shared} href={entry.href}>
              {content}
            </a>
          ) : (
            <button key={key} {...shared} type="button" {...(entry.items ? { 'aria-haspopup': 'menu', 'aria-expanded': sub === index, 'aria-controls': sub === index ? subId : undefined } : {})}>
              {content}
            </button>
          );
        })}
      </div>
      {sub !== null && subItem && isAction(subItem) && subItem.items ? (
        <MenuPanel
          key={sub}
          id={subId}
          label={subItem.text}
          items={subItem.items}
          anchor={subAnchor}
          start="first"
          side="inline-end"
          open={open}
          isSub
          onClose={() => {
            subAnchor.current?.focus();
            setSub(null);
          }}
          onDone={onDone}
        />
      ) : null}
    </>
  );
}

export interface MenuButtonProps extends Omit<ButtonProps, 'href' | 'download' | 'wide' | 'onClick' | 'children' | 'busy'> {
  label: string;
  items: readonly MenuEntry[];
  /** Shows only the icon; the label becomes the name and the tooltip. */
  iconOnly?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
}

/** A button that opens a menu. Down and Enter open it at the first item, Up at the last. */
export function MenuButton({ label, items, icon, iconOnly, defaultOpen = false, onOpenChange, ...rest }: MenuButtonProps) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [panels] = useState(() => new Set<HTMLElement>());
  const [start, setStart] = useState<Start | null>(defaultOpen ? 'first' : null);
  const change = (next: Start | null) => {
    setStart(next);
    if ((next === null) !== (start === null)) onOpenChange?.(next !== null);
  };
  const close = (reason: CloseReason) => {
    if (reason !== 'leave') anchor.current?.focus();
    change(null);
  };
  const button = {
    ...rest,
    ref: anchor,
    'aria-haspopup': 'menu',
    'aria-expanded': start !== null,
    'aria-controls': start === null ? undefined : id,
    onClick: () => change(start === null ? 'first' : null),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      change(event.key === 'ArrowDown' ? 'first' : 'last');
    },
  } as const;
  return (
    <>
      {iconOnly ? (
        <IconButton {...button} icon={icon ?? 'more'} label={label} />
      ) : (
        <Button {...button} icon={icon}>
          {label}
          <Icon name="down" />
        </Button>
      )}
      {start === null ? null : <MenuPanel id={id} label={label} items={items} anchor={anchor} start={start} open={panels} onClose={close} onDone={close} />}
    </>
  );
}
