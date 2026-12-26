/** @jsxImportSource react */
import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { Spinner } from '../../index';
import { usePopover } from '../../shared/usePopover';
import { useWords } from './words';

export interface HoverCardProps {
  /** The page of the record. The card is an extra: everything in it is on that page too. */
  href: string;
  /** The words of the link. */
  children: ReactNode;
  /** Brings the facts when the card is first shown. Nothing in it can be pressed. */
  load: () => Promise<ReactNode>;
}
/* The pointer must rest before the card shows, and may then cross the gap to it. */
const REST_MS = 400;
const LEAVE_MS = 150;

function Panel({ id, anchor, onClose, children, ...hold }: { id: string; anchor: RefObject<HTMLElement | null>; onClose: () => void; onPointerEnter: () => void; onPointerLeave: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  usePopover({ panel, anchor, onClose });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      /* Closes the card, not the dialog under it. */
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return <div ref={panel} id={id} role="tooltip" popover="manual" className="lz-pop lz-hover-card" {...hold}>{children}</div>;
}

/** A link to a record that shows the main facts of it. A finger goes straight to the page. */
export function HoverCard({ href, children, load }: HoverCardProps) {
  const words = useWords();
  const id = useId();
  const anchor = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const asked = useRef(false);
  const [isOpen, setOpen] = useState(false);
  const [facts, setFacts] = useState<ReactNode>(null);
  const [isFailed, setFailed] = useState(false);
  const [hide] = useState(() => () => {
    clearTimeout(timer.current);
    setOpen(false);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = async () => {
    setOpen(true);
    if (asked.current) return;
    asked.current = true;
    setFailed(false);
    try {
      setFacts(await load());
    } catch {
      /* The next time it is asked again. */
      asked.current = false;
      setFailed(true);
    }
  };
  const later = (work: () => void, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(work, ms);
  };
  return (
    <>
      <a
        ref={anchor}
        href={href}
        aria-describedby={isOpen ? id : undefined}
        onPointerEnter={(event: PointerEvent) => {
          if (event.pointerType !== 'touch') later(() => void show(), isOpen ? 0 : REST_MS);
        }}
        onPointerLeave={() => later(hide, LEAVE_MS)}
        onFocus={(event: FocusEvent<HTMLElement>) => {
          if (event.currentTarget.matches(':focus-visible')) void show();
        }}
        onBlur={hide}
      >{children}</a>
      {isOpen ? (
        <Panel key={facts ? 'facts' : 'wait'} id={id} anchor={anchor} onClose={hide} onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={() => later(hide, LEAVE_MS)}>
          {facts ?? (isFailed ? words.failed.split('.')[0] : <Spinner label={words.loading} />)}
        </Panel>
      ) : null}
    </>
  );
}
