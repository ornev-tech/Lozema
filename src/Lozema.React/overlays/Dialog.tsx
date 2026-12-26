/** @jsxImportSource react */
import { createContext, use, useId, useState, type ReactNode } from 'react';
import { Button, IconButton, type ButtonProps } from '../actions/Button';
import { Callout } from '../feedback/messages';
import { useTexts } from '../shared/reader';
import { Modal } from './Modal';

const CloseContext = createContext<() => void>(() => {});

/** A button in a dialog or a side panel that closes it, and asks first when something is unsaved. */
export function CloseButton({ children, ...rest }: Omit<ButtonProps, 'href' | 'download' | 'wide' | 'onClick'>) {
  const texts = useTexts();
  return (
    <Button {...rest} onClick={use(CloseContext)}>
      {children ?? texts.cancel}
    </Button>
  );
}

export interface DialogProps {
  open: boolean;
  title: string;
  size?: 'sm' | 'md' | 'lg' | undefined;
  /** Something was typed and not saved: closing asks first. */
  dirty?: boolean | undefined;
  /** `false` when the step must be answered with a button. */
  closeOnEscape?: boolean | undefined;
  /** The person wants to close it. Set `open` to false. */
  onClose: () => void;
  /** Makes the dialog a form: Enter and a button with `type="submit"` run it. */
  onSubmit?: (() => unknown) | undefined;
  /** The buttons. `CloseButton` is the one that cancels. */
  footer?: ReactNode;
  children: ReactNode;
}

/** Asks before something typed is lost. */
export const useCloseGuard = (isDirty: boolean, onClose: () => void) => {
  const texts = useTexts();
  const [isAsking, setAsking] = useState(false);
  const close = () => (isDirty ? setAsking(true) : onClose());
  const question = (
    <ConfirmDialog
      open={isAsking}
      title={texts.unsavedTitle}
      confirmText={texts.discard}
      cancelText={texts.keepEditing}
      danger
      onCancel={() => setAsking(false)}
      onConfirm={() => {
        setAsking(false);
        onClose();
      }}
    >
      {texts.unsavedText}
    </ConfirmDialog>
  );
  return { close, question };
};

/** A focused task over the page. Its content starts anew each time it opens. On a phone it fills the screen. */
export function Dialog({ open, ...props }: DialogProps) {
  return open ? <OpenDialog {...props} /> : null;
}

function OpenDialog({ title, size = 'md', dirty = false, closeOnEscape = true, onClose, onSubmit, footer, children }: Omit<DialogProps, 'open'>) {
  const id = useId();
  const { close, question } = useCloseGuard(dirty, onClose);
  const content = (
    <>
      <DialogHead id={id} title={title} onClose={close} />
      <div className="lz-dialog-body">{children}</div>
      <DialogFoot close={close}>{footer}</DialogFoot>
    </>
  );
  return (
    <Modal className={`lz-dialog-${size}`} titleId={id} onAsk={closeOnEscape ? close : () => {}}>
      {onSubmit ? (
        <form
          className="lz-dialog-box"
          noValidate
          onSubmit={event => {
            event.preventDefault();
            /* A form in a dialog of a form: React passes the event on to the outer one. */
            event.stopPropagation();
            onSubmit();
          }}
        >
          {content}
        </form>
      ) : (
        <div className="lz-dialog-box">{content}</div>
      )}
      {question}
    </Modal>
  );
}

export function DialogHead({ id, title, onClose, children }: { id: string; title: string; onClose: () => void; children?: ReactNode }) {
  const texts = useTexts();
  return (
    <header className="lz-dialog-head">
      <h2 id={id}>{title}</h2>
      {children}
      <IconButton icon="x" label={texts.close} onClick={onClose} />
    </header>
  );
}

export function DialogFoot({ close, children }: { close: () => void; children: ReactNode }) {
  return children ? (
    <CloseContext value={close}>
      <footer className="lz-dialog-foot">{children}</footer>
    </CloseContext>
  ) : null;
}

export interface ConfirmDialogProps {
  open: boolean;
  /** The question, with the name of what it is about: "Delete order 11077?" */
  title: string;
  /** What follows from it. */
  children: ReactNode;
  /** Names the action, such as Delete. Never "Yes". */
  confirmText: string;
  cancelText?: string | undefined;
  /** Cannot be undone: the button is red and the focus starts on Cancel. */
  danger?: boolean | undefined;
  /** When it returns a promise, the dialog waits for it. If that fails, the dialog stays and shows the message of the error. */
  onConfirm: () => unknown;
  onCancel: () => void;
}

/** Asks before a risky step. */
export function ConfirmDialog({ open, ...props }: ConfirmDialogProps) {
  return open ? <OpenConfirm {...props} /> : null;
}

function OpenConfirm({ title, children, confirmText, cancelText, danger = false, onConfirm, onCancel }: Omit<ConfirmDialogProps, 'open'>) {
  const texts = useTexts();
  const id = useId();
  const [isWaiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancel = () => {
    if (!isWaiting) onCancel();
  };
  const confirm = async () => {
    setError(null);
    const work = onConfirm();
    if (!(work instanceof Promise)) return;
    setWaiting(true);
    try {
      await work;
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : texts.notSaved);
    } finally {
      setWaiting(false);
    }
  };
  return (
    <Modal className="lz-dialog-sm lz-dialog-ask" titleId={id} textId={`${id}-text`} onAsk={cancel}>
      <div className="lz-dialog-box">
        <header className="lz-dialog-head">
          <h2 id={id}>{title}</h2>
        </header>
        <div className="lz-dialog-body">
          <div id={`${id}-text`}>{children}</div>
          {error ? <Callout tone="danger" title={error} announce /> : null}
        </div>
        <footer className="lz-dialog-foot">
          <Button variant={danger ? 'danger' : 'main'} busy={isWaiting} onClick={() => void confirm()}>
            {confirmText}
          </Button>
          <Button data-first={danger ? '' : undefined} aria-disabled={isWaiting || undefined} onClick={cancel}>
            {cancelText ?? texts.cancel}
          </Button>
        </footer>
      </div>
    </Modal>
  );
}

/** What dialogs of Lozema in files of their own are made of. It may change with every version: pages use `Dialog`. */
export const dialogParts = { Modal, DialogFoot };
