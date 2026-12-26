/** @jsxImportSource react */
import type { Side } from '@lozema/core';
import { cloneElement, useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent, type ReactElement, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { usePopover } from '../shared/usePopover';

/* The pointer may cross the gap to the text without losing it. */
const LEAVE_MS = 120;
/* One explanation at a time, whether the pointer or the keyboard asked for it. */
let hideCurrent: (() => void) | null = null;

export interface TooltipOptions {
  side?: Side | undefined;
  /** Milliseconds that the pointer must rest before the text shows. The keyboard shows it at once. */
  delay?: number | undefined;
}

function Tip({ id, anchor, side, onClose, children, ...hold }: { id: string; anchor: RefObject<HTMLElement | null>; side: Side | undefined; onClose: () => void; onPointerEnter: () => void; onPointerLeave: () => void; children: ReactNode }) {
  const panel = useRef<HTMLSpanElement>(null);
  usePopover({ panel, anchor, side, onClose });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <span ref={panel} id={id} role="tooltip" popover="manual" className="lz-pop lz-tip" {...hold}>
      {children}
    </span>
  );
}

/** The behavior of an explanation: handlers for the control, and the text itself. `message` is shown without being asked for. */
export const useTip = (text: string, { side, delay = 0, message }: TooltipOptions & { message?: string | undefined } = {}) => {
  const id = useId();
  const anchor = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);
  const [hide] = useState(() => () => {
    clearTimeout(timer.current);
    setOpen(false);
  });
  const show = () => {
    clearTimeout(timer.current);
    if (hideCurrent !== hide) hideCurrent?.();
    hideCurrent = hide;
    setOpen(true);
  };
  const hideSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(hide, LEAVE_MS);
  };
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (hideCurrent === hide) hideCurrent = null;
    },
    [hide],
  );
  const shown = message ?? (open ? text : undefined);
  const control = {
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      anchor.current = event.currentTarget;
      clearTimeout(timer.current);
      if (delay) timer.current = setTimeout(show, delay);
      else show();
    },
    onPointerLeave: hideSoon,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      anchor.current = event.currentTarget;
      if (event.currentTarget.matches(':focus-visible')) show();
    },
    onBlur: hide,
    onClick: (event: SyntheticEvent<HTMLElement>) => {
      anchor.current = event.currentTarget;
      hide();
    },
  };
  const tip =
    shown === undefined ? null : (
      <Tip id={id} anchor={anchor} side={side} onClose={hide} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={hideSoon}>
        {shown}
      </Tip>
    );
  return { control, tip, describedBy: shown === undefined ? undefined : id };
};

type Handlers = Partial<Record<keyof ReturnType<typeof useTip>['control'], (event: never) => unknown>>;

/** The explanation hears of each event first, then the control itself, whose answer counts. */
export const withOwn = (control: ReturnType<typeof useTip>['control'], own: object) =>
  Object.fromEntries(
    Object.entries(control).map(([name, handler]) => [
      name,
      (event: never) => {
        handler(event);
        return (own as Handlers)[name as keyof Handlers]?.(event);
      },
    ]),
  );

export interface TooltipProps extends TooltipOptions {
  /** One short sentence. It must not be the only place where something is said. */
  text: string;
  /** The control that is explained. It must be able to take the focus. */
  children: ReactElement<Handlers & { 'aria-describedby'?: string | undefined }>;
}

export function Tooltip({ text, side, delay, children }: TooltipProps) {
  const { control, tip, describedBy } = useTip(text, { side, delay });
  const both = withOwn(control, children.props);
  return (
    <>
      {cloneElement(children, { ...both, 'aria-describedby': describedBy ?? children.props['aria-describedby'] })}
      {tip}
    </>
  );
}
