/** @jsxImportSource react */
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from '../actions/Button';
import { Callout } from '../feedback/messages';
import { isModalOpen } from '@lozema/core';
import { useTexts } from '../shared/reader';
import { ConfirmDialog, useCloseGuard } from './Dialog';

export interface RecordPanelProps {
  /** The name of the record, or "New order". It is the heading of the page. */
  title: string;
  /** 2 when the page has a heading of its own, such as a list with the record beside it. */
  level?: 1 | 2;
  /** Beside the name, such as a badge. */
  status?: ReactNode;
  /** Can be read but not changed: there is nothing to save or delete. */
  readOnly?: boolean | undefined;
  dirty?: boolean | undefined;
  /** When it returns a promise, the panel waits for it. If that fails, it shows the message of the error. */
  onSave?: (() => unknown) | undefined;
  /** Asked first. What it does when it is done, such as closing, belongs to the page. */
  onDelete?: (() => unknown) | undefined;
  onClose: () => void;
  /** The neighbors in the list. Leave one out at the end of the list. */
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  /** A short summary beside the form. */
  side?: ReactNode;
  children: ReactNode;
}

/* It receives the focus when a record opens, also in the same place, so its name is read out. */
function RecordTitle({ title, level }: { title: string; level: 1 | 2 }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const Heading = `h${level}` as const;
  /* Before the browser draws, so that the focus never stands on nothing while a record takes the place of its skeleton. */
  useLayoutEffect(() => heading.current?.focus(), []);
  return (
    <Heading ref={heading} tabIndex={-1}>
      {title}
    </Heading>
  );
}

/** One record in the page. Ctrl or Command and S saves. See `useAddress` for the address of the record. */
export function RecordPanel({ title, level = 1, status, readOnly = false, dirty = false, onSave, onDelete, onClose, onPrevious, onNext, side, children }: RecordPanelProps) {
  const texts = useTexts();
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setDeleting] = useState(false);
  /* What was to happen when the person agreed to lose the changes. */
  const [leave, setLeave] = useState<() => void>(() => onClose);
  const { close, question } = useCloseGuard(dirty, leave);
  const go = (where: () => void) => {
    setLeave(() => where);
    if (dirty) close();
    else where();
  };
  const canSave = !readOnly && onSave !== undefined;
  const save = async () => {
    if (!canSave || isSaving) return;
    setError(null);
    const work = onSave();
    if (!(work instanceof Promise)) return;
    setSaving(true);
    try {
      await work;
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : texts.notSaved);
    } finally {
      setSaving(false);
    }
  };
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || isModalOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      go(onClose);
    } else if (event.code === 'KeyS' && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && canSave) {
      event.preventDefault();
      if (!event.repeat) void save();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);
  return (
    <article className="lz-record">
      <header className="lz-record-head">
        <IconButton icon="back" label={texts.backToList} onClick={() => go(onClose)} />
        <RecordTitle key={title} title={title} level={level} />
        {status}
        <div className="lz-record-actions">
          {onPrevious || onNext ? (
            <>
              {/* Above, because the pointer goes on to the buttons of the record below. */}
              <IconButton icon="back" side="block-start" label={texts.previousRecord} disabled={!onPrevious} onClick={() => onPrevious && go(onPrevious)} />
              <IconButton icon="next" side="block-start" label={texts.nextRecord} disabled={!onNext} onClick={() => onNext && go(onNext)} />
            </>
          ) : null}
          {onDelete && !readOnly ? (
            <Button icon="trash" onClick={() => setDeleting(true)}>
              {texts.delete}
            </Button>
          ) : null}
          {canSave ? (
            <Button variant="main" busy={isSaving} aria-keyshortcuts="Control+S Meta+S" onClick={() => void save()}>
              {texts.save}
            </Button>
          ) : null}
        </div>
      </header>
      {error ? <Callout tone="danger" title={error} announce onClose={() => setError(null)} /> : null}
      <div className={side ? 'lz-record-parts' : undefined}>
        <div>{children}</div>
        {side ? <aside className="lz-record-side">{side}</aside> : null}
      </div>
      {question}
      {onDelete ? (
        <ConfirmDialog
          open={isDeleting}
          title={texts.deleteTitle.replace('#', () => title)}
          confirmText={texts.delete}
          danger
          onCancel={() => setDeleting(false)}
          onConfirm={async () => {
            await onDelete();
            setDeleting(false);
          }}
        >
          {texts.deleteText}
        </ConfirmDialog>
      ) : null}
    </article>
  );
}
