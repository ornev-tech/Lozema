/** @jsxImportSource react */
import type { AnyIcon } from '@lozema/core';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { useRoving } from '../shared/useRoving';
import { Button, IconButton, type ButtonVariant } from './Button';
import { ButtonGroup } from './groups';
import { MenuButton, type MenuEntry } from './Menu';

export interface ToolbarAction {
  label: string;
  icon?: AnyIcon | undefined;
  iconOnly?: boolean | undefined;
  variant?: ButtonVariant | undefined;
  /** Set for an option that is on or off. */
  pressed?: boolean | undefined;
  disabled?: boolean | undefined;
  busy?: boolean | undefined;
  /** Opens a menu instead of running an action. */
  items?: readonly MenuEntry[] | undefined;
  onClick?: (() => unknown) | undefined;
}
export type ToolbarItem = ToolbarAction | 'separator' | { group: string; items: readonly ToolbarAction[] };

export interface ToolbarProps {
  label: string;
  items: readonly ToolbarItem[];
  /** Always in view before the items, such as a search field. */
  start?: ReactNode;
  /** Always in view after the items. */
  end?: ReactNode;
  /** What happens to items without room: they move into a menu, or to the next line. */
  overflow?: 'menu' | 'wrap' | undefined;
}

const actionButton = ({ label, icon, iconOnly, variant, pressed, disabled, busy, items, onClick }: ToolbarAction) => {
  const look = { variant: variant ?? (iconOnly ? ('quiet' as const) : undefined), disabled };
  if (items) return <MenuButton key={label} {...look} label={label} items={items} icon={icon} iconOnly={iconOnly} />;
  const shared = { ...look, busy, onClick, 'aria-pressed': pressed };
  return iconOnly && icon ? (
    <IconButton key={label} {...shared} icon={icon} label={label} />
  ) : (
    <Button key={label} {...shared} icon={icon}>
      {label}
    </Button>
  );
};

const menuEntry = ({ label, icon, variant, pressed, disabled, busy, items, onClick }: ToolbarAction): MenuEntry => ({
  text: label,
  icon,
  danger: variant === 'danger',
  checked: pressed,
  choice: 'many',
  disabled: disabled || busy,
  items,
  onSelect: () => void onClick?.(),
});
const menuEntries = (item: ToolbarItem): MenuEntry[] => {
  if (item === 'separator') return ['separator'];
  return 'group' in item ? [{ title: item.group }, ...item.items.map(menuEntry)] : [menuEntry(item)];
};

/** The actions of a page or a table in one row. */
export function Toolbar({ label, items, start, end, overflow = 'menu' }: ToolbarProps) {
  const texts = useTexts();
  const bar = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  /* The number of items on the first line. The others have wrapped below it, out of sight. */
  const [fits, setFits] = useState(items.length);
  const isMenu = overflow === 'menu';
  useLayoutEffect(() => {
    const element = row.current;
    if (!element || !isMenu) return undefined;
    const measure = () => {
      const all = [...element.children] as HTMLElement[];
      const [first] = all;
      const below = first ? all.findIndex(item => item.offsetTop >= first.offsetTop + first.offsetHeight / 2) : -1;
      setFits(below === -1 ? all.length : below);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- new items are new elements to watch
  }, [items, isMenu]);

  const shown = isMenu ? fits : items.length;
  const hidden = items.slice(shown).flatMap(menuEntries);
  if (hidden[0] === 'separator') hidden.shift();
  /* A line at the end of the row separates nothing. */
  const isOver = (index: number) => index >= shown || (index === shown - 1 && hidden.length > 0 && items[index] === 'separator');
  return (
    <div ref={bar} role="toolbar" aria-label={label} tabIndex={-1} className={classes('lz-toolbar', isMenu && 'lz-toolbar-one-line')} {...useRoving(bar)}>
      {start}
      <div ref={row} className="lz-toolbar-items">
        {items.map((item, index) => {
          const over = isOver(index) || undefined;
          if (item === 'separator') return <hr key={`line-${index}`} aria-orientation="vertical" className="lz-toolbar-line" data-over={over} />;
          return (
            <span key={'group' in item ? item.group : item.label} data-over={over}>
              {'group' in item ? (
                <ButtonGroup label={item.group} joined>
                  {item.items.map(actionButton)}
                </ButtonGroup>
              ) : (
                actionButton(item)
              )}
            </span>
          );
        })}
      </div>
      {hidden.length ? <MenuButton label={texts.more} items={hidden} icon="more" iconOnly variant="quiet" /> : null}
      {end}
    </div>
  );
}
