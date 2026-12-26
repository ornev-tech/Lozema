/** @jsxImportSource react */
import { isRtl } from '@lozema/core';
import { useId, useRef, useState } from 'react';
import { lzMenuPanel as MenuPanel, type MenuEntry } from '../index';

export interface RowMenuProps {
  /** Names the record: "Actions of order 1001". */
  label: string;
  /** The same actions as in the menu of the row, because nobody can see that a right press does something. */
  items: readonly MenuEntry[];
  /** Where the pointer was, in the window. */
  at: { x: number; y: number };
  /** Give the focus back to the row when `isDone`. Otherwise the person has gone somewhere else. */
  onClose: (isDone: boolean) => void;
}

/** The actions of a row at the place that was pressed with the right button, held on a touch screen, or opened with the menu key. */
export function RowMenu({ label, items, at, onClose }: RowMenuProps) {
  const id = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  const [open] = useState(() => new Set<HTMLElement>());
  /* The pointer is measured from the left. */
  const [start, top] = [`${isRtl(document.documentElement) ? document.documentElement.clientWidth - at.x : at.x}px`, `${at.y}px`];
  const close = (reason: string) => onClose(reason !== 'leave');
  return (
    <>
      <span ref={anchor} className="lz-menu-place" style={{ '--lz-width': start, '--lz-height': top }} />
      <MenuPanel id={id} label={label} items={items} anchor={anchor} start="first" open={open} onClose={close} onDone={close} />
    </>
  );
}
