/** @jsxImportSource react */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton } from '../actions/Button';
import { useTopModal } from '../shared/modals';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { ToneIcon, type MessageTone } from './messages';

export interface ToastOptions {
  tone?: MessageTone | undefined;
  /** A shortcut, such as Undo. The same must also be possible somewhere else on the page. */
  action?: { text: string; run: () => void } | undefined;
  /** Milliseconds. An error stays until it is closed. */
  duration?: number | undefined;
}
interface Toast extends ToastOptions {
  id: number;
  text: string;
  tone: MessageTone;
  /** What is left of its time. Kept here, because the messages are drawn anew when a dialog opens or closes. */
  left: { ms: number };
}
interface Spoken {
  id: number;
  text: string;
  isUrgent: boolean;
}
interface State {
  toasts: readonly Toast[];
  spoken: Spoken | null;
}

const DURATION_MS = 6000;
/** More than these would not fit a phone. Then the oldest one that is no error leaves early. */
const MOST = 4;
const nothing: State = { toasts: [], spoken: null };
let state = nothing;
let lastId = 0;
const listeners = new Set<() => void>();
const change = (next: Partial<State>) => {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Says something to screen readers without showing it, such as the number of rows after a filter. Needs `Toasts` on the page. */
export const announce = (text: string, isUrgent = false): void => change({ spoken: { id: ++lastId, text, isUrgent } });

/** Shows a short result. Can be called from anywhere; `Toasts` shows it. Returns a function that closes it. */
export const showToast = (text: string, options: ToastOptions = {}): (() => void) => {
  const id = ++lastId;
  const tone = options.tone ?? 'success';
  const early = state.toasts.length < MOST ? undefined : state.toasts.find(toast => toast.tone !== 'danger');
  const left = { ms: options.duration ?? (tone === 'danger' ? Infinity : DURATION_MS) };
  change({ toasts: [...state.toasts.filter(toast => toast !== early), { ...options, id, text, tone, left }], spoken: { id, text, isUrgent: tone === 'danger' } });
  return () => closeToast(id);
};
const closeToast = (id: number) => change({ toasts: state.toasts.filter(toast => toast.id !== id) });

function ToastItem({ toast, isHeld, onClose }: { toast: Toast; isHeld: boolean; onClose: () => void }) {
  const texts = useTexts();
  const { tone, text, action, id, left } = toast;
  useEffect(() => {
    if (isHeld || !Number.isFinite(left.ms)) return undefined;
    const start = performance.now();
    const timer = setTimeout(() => closeToast(id), left.ms);
    return () => {
      clearTimeout(timer);
      left.ms -= performance.now() - start;
    };
  }, [isHeld, id, left]);
  return (
    <li className={classes('lz-toast lz-arrive', (tone === 'success' || tone === 'danger') && `lz-toast-${tone}`)} data-toast={id}>
      <ToneIcon tone={tone} />
      <span>{text}</span>
      {action ? (
        <Button
          size="sm"
          variant="quiet"
          onClick={() => {
            onClose();
            action.run();
          }}
        >
          {action.text}
        </Button>
      ) : null}
      <IconButton icon="x" label={texts.close} onClick={onClose} />
    </li>
  );
}

/* A place must exist for a moment before its words are read, and it moves when a dialog opens or closes. So a new place waits a little, then says only what no earlier place has said. */
const SETTLE_MS = 100;
let lastSaid = 0;

function Speaker() {
  const { spoken } = useSyncExternalStore(subscribe, () => state, () => nothing);
  const [saidBefore] = useState(() => lastSaid);
  const [isReady, setReady] = useState(false);
  const place = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  const words = isReady && spoken && spoken.id > saidBefore ? spoken : null;
  useEffect(() => {
    /* Not when the dialog around it has just closed. */
    if (words && place.current?.isConnected) lastSaid = words.id;
  }, [words]);
  /* The only places that are read out. A new key makes the same words count as new. */
  return (
    <>
      <output ref={place} className="lz-sr">{words && !words.isUrgent ? <span key={words.id}>{words.text}</span> : null}</output>
      <div className="lz-sr" role="alert">
        {words?.isUrgent ? <span key={words.id}>{words.text}</span> : null}
      </div>
    </>
  );
}

function ToastStack() {
  const texts = useTexts();
  const { toasts } = useSyncExternalStore(subscribe, () => state, () => nothing);
  const box = useRef<HTMLElement>(null);
  const cameFrom = useRef<HTMLElement>(null);
  const [isPointed, setPointed] = useState(false);
  const [isFocused, setFocused] = useState(false);
  const newest = toasts.at(-1)?.id;

  /* Opened again for each new toast, so that it lies above a dialog that opened in the meantime. Never while it holds the focus, which it would lose. */
  useEffect(() => {
    const element = box.current;
    /* A dialog that closes takes its place away before the new one is ready. */
    if (!element?.isConnected) return;
    if (newest === undefined) {
      if (element.matches(':popover-open')) element.hidePopover();
      return;
    }
    if (element.contains(document.activeElement)) return;
    if (element.matches(':popover-open')) element.hidePopover();
    element.showPopover();
  }, [newest]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'F8' || !state.toasts.length) return;
      event.preventDefault();
      box.current?.querySelector<HTMLElement>('li:last-child button')?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const close = (id: number) => {
    const isHere = box.current?.contains(document.activeElement) ?? false;
    closeToast(id);
    if (!isHere) return;
    setFocused(false);
    if (cameFrom.current?.isConnected) cameFrom.current.focus();
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the time stops while somebody reads, and Escape closes what has the focus
    <section
      ref={box}
      popover="manual"
      aria-label={texts.messages}
      className="lz-toasts"
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={({ relatedTarget, currentTarget }) => {
        setFocused(true);
        /* With F8 or with Tab. */
        if (relatedTarget instanceof HTMLElement && !currentTarget.contains(relatedTarget)) cameFrom.current = relatedTarget;
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={event => {
        const id = (event.target as HTMLElement).closest<HTMLElement>('[data-toast]')?.dataset['toast'];
        if (event.key !== 'Escape' || !id) return;
        event.preventDefault();
        event.stopPropagation();
        close(Number(id));
      }}
    >
      <ul className="lz-toast-list">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} isHeld={isPointed || isFocused} onClose={() => close(toast.id)} />
        ))}
      </ul>
    </section>
  );
}

/** Shows the toasts and speaks for `announce`. Put it once on the page, inside `LozemaProvider`. F8 moves the focus to the newest toast and Escape closes it. */
export function Toasts() {
  /* Everything outside an open modal dialog is off: its buttons cannot be pressed and its words are not read. */
  const modal = useTopModal();
  const content = (
    <>
      <ToastStack />
      <Speaker />
    </>
  );
  return modal ? createPortal(content, modal) : content;
}
