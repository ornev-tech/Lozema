import { useEffect, useRef, useState } from 'react';
import { announce } from '../index';

export type AddImage = (file: File, tools: { signal: AbortSignal; onProgress: (part: number) => void }) => Promise<unknown>;
export interface Upload {
  id: number;
  file: File;
  state: 'waiting' | 'sending' | 'failed' | 'refused';
  progress: number;
  /** Shows the picture before the server has it. */
  preview: string | null;
  error?: string | undefined;
}
let lastId = 0;

/** Sends files one after the other, so that the images stand in the order in which they were chosen. */
export const useImageUploads = (onAdd: AddImage | undefined, failedText: string) => {
  const [uploads, setUploads] = useState<readonly Upload[]>([]);
  /* The newest list and function, for answers that arrive later. */
  const current = useRef(uploads);
  const send = useRef(onAdd);
  const running = useRef<{ id: number; control: AbortController } | null>(null);
  useEffect(() => {
    send.current = onAdd;
  });
  const put = (next: readonly Upload[]) => {
    current.current = next;
    setUploads(next);
  };
  const patch = (id: number, change: Partial<Upload>) => put(current.current.map(one => (one.id === id ? { ...one, ...change } : one)));
  const drop = (id: number) => {
    const preview = current.current.find(one => one.id === id)?.preview;
    if (preview) URL.revokeObjectURL(preview);
    put(current.current.filter(one => one.id !== id));
  };
  const next = async (): Promise<void> => {
    const waiting = current.current.find(one => one.state === 'waiting');
    if (running.current || !waiting || !send.current) return;
    const { id, file } = waiting;
    const control = new AbortController();
    running.current = { id, control };
    patch(id, { state: 'sending' });
    try {
      await send.current(file, { signal: control.signal, onProgress: part => patch(id, { progress: Math.max(0, Math.min(1, part)) }) });
      if (!control.signal.aborted) drop(id);
    } catch (error) {
      if (!control.signal.aborted) {
        const reason = error instanceof Error && error.message ? error.message : failedText;
        patch(id, { state: 'failed', error: reason });
        announce(`${file.name}: ${reason}`);
      }
    } finally {
      running.current = null;
    }
    await next();
  };
  /** Files with an error are shown with it and not sent. */
  const add = (files: readonly { file: File; error: string | null }[]) => {
    const added = files.map(({ file, error }): Upload => ({ id: ++lastId, file, progress: 0, state: error ? 'refused' : 'waiting', preview: error ? null : URL.createObjectURL(file), ...(error ? { error } : {}) }));
    put([...current.current, ...added]);
    const refused = added.filter(one => one.error);
    if (refused.length) announce(refused.map(one => `${one.file.name}: ${one.error}`).join('. '));
    void next();
  };
  const remove = (id: number) => {
    if (running.current?.id === id) running.current.control.abort();
    drop(id);
  };
  const again = (id: number) => {
    patch(id, { state: 'waiting', progress: 0, error: undefined });
    void next();
  };
  /* Leaving the page stops what is still being sent. */
  useEffect(() => () => {
    running.current?.control.abort();
    for (const { preview } of current.current) if (preview) URL.revokeObjectURL(preview);
    current.current = [];
  }, []);
  return { uploads, add, remove, again };
};
