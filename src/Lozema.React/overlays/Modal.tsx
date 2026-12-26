/** @jsxImportSource react */
import { useEffectEvent, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { openModal } from '@lozema/core';

const FIELDS = 'input:not(:disabled, [type="hidden"]), select:not(:disabled), textarea:not(:disabled)';
const BUTTONS = 'a[href], button:not(:disabled)';

interface ModalProps {
  className: string;
  style?: CSSProperties | undefined;
  titleId: string;
  /** An alert dialog also reads this text when it opens. */
  textId?: string | undefined;
  /** Escape, the back gesture of a phone, or a press beside it when `isLight`. */
  onAsk: () => void;
  isLight?: boolean | undefined;
  /** Where the focus goes back to. It is filled in when it is empty. */
  returnToRef?: RefObject<Element | null> | undefined;
  children: ReactNode;
}

/** The dialog element of the browser: the page behind it is off, and Tab stays inside. It is open for as long as it is rendered. */
export function Modal({ className, style, titleId, textId, onAsk, isLight = false, returnToRef, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isOurs = useRef(false);
  const isDownOutside = useRef(false);
  const ask = useEffectEvent(onAsk);
  const origin = useEffectEvent(() => {
    const from = returnToRef?.current ?? document.activeElement;
    if (returnToRef) returnToRef.current = from;
    return from;
  });

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return undefined;
    isOurs.current = false;
    const close = openModal(element, origin());
    const find = (selector: string) => element.querySelector<HTMLElement>(selector);
    (find('[data-first]') ?? find(`.lz-dialog-body :is(${FIELDS})`) ?? find(`.lz-dialog-foot :is(${BUTTONS})`) ?? find(BUTTONS))?.focus();
    /* A browser may close a dialog without asking, such as on a second back gesture. It opens again, and the page decides. */
    const onClosed = (event: Event) => {
      if (event.target !== element || isOurs.current || element.open) return;
      element.showModal();
      ask();
    };
    element.addEventListener('close', onClosed);
    return () => {
      isOurs.current = true;
      element.removeEventListener('close', onClosed);
      close();
    };
  }, []);

  const isOutside = (event: { target: EventTarget; clientX: number; clientY: number }) => {
    if (event.target !== dialog.current) return false;
    const { left, right, top, bottom } = dialog.current.getBoundingClientRect();
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and the press beside it are the ways out that people expect
    <dialog
      ref={dialog}
      className={`lz-dialog lz-arrive ${className}`}
      style={style}
      role={textId ? 'alertdialog' : undefined}
      aria-labelledby={titleId}
      aria-describedby={textId}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onAsk();
      }}
      onCancel={event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onAsk();
      }}
      onPointerDown={event => {
        isDownOutside.current = isOutside(event);
      }}
      onClick={event => {
        /* Both ends of the press must be outside, or marking text with the mouse would close it. */
        if (isLight && isDownOutside.current && isOutside(event)) onAsk();
      }}
    >
      {children}
    </dialog>
  );
}
