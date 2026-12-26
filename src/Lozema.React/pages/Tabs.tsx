/** @jsxImportSource react */
import { arrowStep, formatNumber, isRtl, type AnyIcon } from '@lozema/core';
import { useEffect, useEffectEvent, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Select } from '../choices/Select';
import { Badge } from '../feedback/marks';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { SHOW } from '../shared/reveal';
import { useIsWide } from '../shared/useIsWide';

export interface TabItem {
  id: string;
  label: string;
  icon?: AnyIcon | undefined;
  count?: number | undefined;
  /** Errors in the fields of this tab. They show on the tab, because its fields may be out of sight. */
  errors?: number | undefined;
  disabled?: boolean | undefined;
  /** Stays on the page while another tab is open, so nothing typed in it is lost. */
  content: ReactNode;
}
export interface TabsProps {
  /** Names the list of tabs. */
  label: string;
  items: readonly TabItem[];
  selected: string;
  onSelect: (id: string) => void;
  /** A list at the start side, for settings. On a phone it becomes a choice above the content. */
  vertical?: boolean | undefined;
  /** `manual` when opening a tab is slow: the arrow keys then only move, and Enter opens. */
  activation?: 'auto' | 'manual' | undefined;
}

/** Related views of one thing, one at a time. */
export function Tabs({ label, items, selected, onSelect, vertical = false, activation = 'auto' }: TabsProps) {
  const reader = useReader();
  const texts = useTexts();
  const id = useId();
  const isWide = useIsWide();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const isChoice = vertical && !isWide;
  useEffect(() => {
    /* Only sideways inside the list: the page itself does not jump. */
    const row = list.current;
    const tab = [...(row?.children ?? [])].find(child => child instanceof HTMLElement && child.dataset['tab'] === selected);
    if (!row || !tab) return;
    const [a, b] = [row.getBoundingClientRect(), tab.getBoundingClientRect()];
    if (b.left < a.left) row.scrollLeft -= a.left - b.left;
    else if (b.right > a.right) row.scrollLeft += b.right - a.right;
  }, [selected]);

  /* A field that somebody looks for opens its tab. */
  const show = useEffectEvent((event: Event) => {
    const panel = event.target instanceof Element ? event.target.closest(`[data-tabs="${id}"]`) : null;
    if (panel instanceof HTMLElement && panel.hidden && panel.dataset['panel']) onSelect(panel.dataset['panel']);
  });
  useEffect(() => {
    const place = box.current;
    const listener = (event: Event) => show(event);
    place?.addEventListener(SHOW, listener);
    return () => place?.removeEventListener(SHOW, listener);
  }, []);

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];
    const at = tabs.indexOf(event.target as HTMLButtonElement);
    const { key } = event;
    const step = vertical ? (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0) : arrowStep(key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const to = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : step ? (at + step + tabs.length) % tabs.length : null;
    if (to === null || at < 0) return;
    event.preventDefault();
    const tab = tabs[to];
    tab?.focus();
    if (activation === 'auto' && tab?.dataset['tab']) onSelect(tab.dataset['tab']);
  };
  /* When no tab is selected, the Tab key still enters the list. */
  const stop = items.some(item => item.id === selected) ? selected : items.find(item => !item.disabled)?.id;
  return (
    <div ref={box} className={vertical ? 'lz-tabs-beside' : 'lz-tabs-above'}>
      {isChoice ? (
        <Select aria-label={label} value={selected} onChange={value => value && onSelect(value)} items={items.map(item => ({ value: item.id, text: item.errors ? `${item.label} (${texts.errorsIn.replace('#', formatNumber(item.errors, reader))})` : item.label, disabled: item.disabled }))} />
      ) : (
        <div ref={list} role="tablist" tabIndex={-1} aria-label={label} aria-orientation={vertical ? 'vertical' : undefined} className={vertical ? 'lz-tabs-list' : 'lz-tabs'} onKeyDown={move}>
          {items.map(item => (
            <button key={item.id} type="button" role="tab" id={`${id}-${item.id}`} data-tab={item.id} aria-selected={item.id === selected} aria-controls={`${id}-${item.id}-panel`} tabIndex={item.id === stop ? 0 : -1} disabled={item.disabled} onClick={() => onSelect(item.id)}>
              {item.icon ? <Icon name={item.icon} /> : null}
              {item.label}
              {item.count === undefined ? null : <Badge><bdi className="lz-num">{formatNumber(item.count, reader)}</bdi></Badge>}
              {item.errors ? <Badge tone="danger">{texts.errorsIn.replace('#', formatNumber(item.errors, reader))}</Badge> : null}
            </button>
          ))}
        </div>
      )}
      <div>
        {items.map(item => (
          <div key={item.id} role={isChoice ? undefined : 'tabpanel'} id={`${id}-${item.id}-panel`} aria-labelledby={isChoice ? undefined : `${id}-${item.id}`} hidden={item.id !== selected} data-tabs={id} data-panel={item.id} className="lz-tab-panel">
            {item.content}
          </div>
        ))}
      </div>
    </div>
  );
}
