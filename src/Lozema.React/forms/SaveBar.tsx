/** @jsxImportSource react */
import { isModalOpen } from '@lozema/core';
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { Button } from '../actions/Button';
import { useTexts } from '../shared/reader';
import { useLeaveGuard } from './useLeaveGuard';

export interface SaveBarProps {
  /** Something differs from what is saved. The bar shows only then, and leaving the page asks first. */
  dirty: boolean;
  saving?: boolean | undefined;
  /** In place of "Unsaved changes", such as why saving failed. */
  message?: string | undefined;
  saveText?: string | undefined;
  /** Runs on the button and on Ctrl or Command with S. */
  onSave: () => void;
  onDiscard: () => void;
  /** More buttons, such as "Save and close". */
  children?: ReactNode;
}

/** Keeps Save in view at the end of the page while something is unsaved. */
export function SaveBar({ dirty, saving = false, message, saveText, onSave, onDiscard, children }: SaveBarProps) {
  const texts = useTexts();
  const question = useLeaveGuard(dirty);
  const status = saving ? texts.saving : dirty ? (message ?? texts.unsavedTitle) : '';
  const save = useEffectEvent(() => {
    if (!saving) onSave();
  });
  useEffect(() => {
    if (!dirty) return undefined;
    const listener = (event: KeyboardEvent) => {
      /* By its place on the keyboard: with Arabic letters the same key types س. */
      if (event.code !== 'KeyS' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || isModalOpen()) return;
      event.preventDefault();
      if (!event.repeat) save();
    };
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, [dirty]);
  return (
    <>
      {/* Always there, or a screen reader would miss the first change. */}
      <output className="lz-sr">{status}</output>
      {dirty || saving ? (
        <div className="lz-savebar">
          <Button variant="main" busy={saving} onClick={save}>
            {saveText ?? texts.save}
          </Button>
          {children}
          <Button variant="quiet" aria-disabled={saving || undefined} onClick={() => saving || onDiscard()}>
            {texts.discard}
          </Button>
          <span aria-hidden="true">{status}</span>
        </div>
      ) : null}
      {question}
    </>
  );
}
