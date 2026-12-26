/** @jsxImportSource react */
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ToggleButton } from '../actions/Button';
import { isModalOpen } from '@lozema/core';
import { useTexts } from '../shared/reader';
import { useIsWide } from '../shared/useIsWide';
import { DialogFoot, DialogHead, useCloseGuard } from './Dialog';
import { Modal } from './Modal';

export interface SidePanelProps {
  open: boolean;
  title: string;
  /** Any CSS length. */
  width?: string | undefined;
  /** Stays beside the page, which can still be used. On a phone it is always over the page. */
  pinned?: boolean | undefined;
  /** Shows the pin. The content is drawn anew when the panel is pinned, so what is typed in it belongs to the page. */
  onPin?: ((pinned: boolean) => void) | undefined;
  dirty?: boolean | undefined;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Details at the end side of the page. To pin it, put it after the page content in an element with the class `lz-beside`. */
export function SidePanel({ open, ...props }: SidePanelProps) {
  return open ? <OpenPanel {...props} /> : null;
}

function OpenPanel({ title, width, pinned = false, onPin, dirty = false, onClose, footer, children }: Omit<SidePanelProps, 'open'>) {
  const texts = useTexts();
  const id = useId();
  const isWide = useIsWide();
  const cameFrom = useRef<Element>(null);
  /* The focus was on the pin, which is drawn anew in the other place. */
  const [isMoved, setMoved] = useState(false);
  const { close, question } = useCloseGuard(dirty, onClose);
  const style = width ? { '--lz-width': width } : undefined;
  const content = (
    <div className="lz-dialog-box">
      <DialogHead id={id} title={title} onClose={close}>
        {onPin && isWide ? (
          <ToggleButton size="sm" label={texts.pin} pressed={pinned} onChange={next => { setMoved(true); onPin(next); }} />
        ) : null}
      </DialogHead>
      <div className="lz-dialog-body">{children}</div>
      <DialogFoot close={close}>{footer}</DialogFoot>
    </div>
  );
  return pinned && isWide ? (
    <Pinned titleId={id} style={style} onAsk={close} cameFromRef={cameFrom} takesFocus={isMoved}>
      {content}
      {question}
    </Pinned>
  ) : (
    <Modal className="lz-dialog-side" style={style} titleId={id} onAsk={close} returnToRef={cameFrom} isLight>
      {content}
      {question}
    </Modal>
  );
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

interface PinnedProps {
  titleId: string;
  style: Record<`--lz-${string}`, string> | undefined;
  onAsk: () => void;
  /** Where the focus was on the page. */
  cameFromRef: RefObject<Element | null>;
  takesFocus: boolean;
  children: ReactNode;
}

function Pinned({ titleId, style, onAsk, cameFromRef, takesFocus, children }: PinnedProps) {
  const panel = useRef<HTMLElement>(null);
  const enter = () => panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  const leave = () => {
    const place = cameFromRef.current instanceof HTMLElement && cameFromRef.current.isConnected ? cameFromRef.current : document.querySelector<HTMLElement>(`main :is(${FOCUSABLE})`);
    place?.focus();
  };
  const start = useEffectEvent(() => {
    if (takesFocus) enter();
  });
  const end = useEffectEvent((isHere: boolean) => {
    if (isHere) leave();
  });
  useLayoutEffect(() => {
    const element = panel.current;
    start();
    return () => end(element?.contains(document.activeElement) ?? false);
  }, []);
  /* F6 goes from the page to the panel and back to where it was. */
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'F6' || event.defaultPrevented || isModalOpen()) return;
    event.preventDefault();
    if (panel.current?.contains(document.activeElement)) {
      leave();
      return;
    }
    cameFromRef.current = document.activeElement === document.body ? null : document.activeElement;
    enter();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape closes it only while the focus is in it
    <aside
      ref={panel}
      className="lz-pinned"
      style={style}
      aria-labelledby={titleId}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onAsk();
      }}
    >
      {children}
    </aside>
  );
}
