import { useCallback, useEffect, useRef, useState } from 'react';
import { announce } from '../index';
import type { Attachment, AttachmentStorage } from './storage';

export interface Upload {
  id: number;
  file: File;
  state: 'waiting' | 'sending' | 'failed' | 'refused';
  /** 0 to 1 */
  progress: number;
  /** Shows an image before the server has it. */
  preview: string | null;
  error?: string | undefined;
}
/* More at once does not make the whole faster, and a phone may lose all of them. */
const AT_ONCE = 3;
let lastId = 0;
const reasonOf = (error: unknown, otherwise: string) => (error instanceof Error && error.message ? error.message : otherwise);

/** The kept files and the ones on their way. */
export const useAttachments = (storage: AttachmentStorage, { failedText, uploadedText, onChange }: { failedText: string; uploadedText: string; onChange: ((attachments: readonly Attachment[], isUploading: boolean) => void) | undefined }) => {
  const [kept, setKept] = useState<readonly Attachment[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<readonly Upload[]>([]);
  const now = useRef({ kept, uploads });
  const running = useRef(new Map<number, AbortController>());
  const tools = useRef({ storage, onChange });
  useEffect(() => {
    tools.current = { storage, onChange };
  });

  const put = (change: { kept?: readonly Attachment[]; uploads?: readonly Upload[] }, tell = true) => {
    now.current = { ...now.current, ...change };
    if (change.kept) setKept(change.kept);
    if (change.uploads) setUploads(change.uploads);
    if (tell && now.current.kept) tools.current.onChange?.(now.current.kept, now.current.uploads.some(({ state }) => state === 'waiting' || state === 'sending'));
  };
  const patch = (id: number, change: Partial<Upload>, tell = true) => put({ uploads: now.current.uploads.map(one => (one.id === id ? { ...one, ...change } : one)) }, tell);
  const without = (id: number) => {
    const preview = now.current.uploads.find(one => one.id === id)?.preview;
    if (preview) URL.revokeObjectURL(preview);
    return now.current.uploads.filter(one => one.id !== id);
  };

  const loading = useRef<AbortController>(null);
  const load = useCallback(async () => {
    loading.current?.abort();
    const control = new AbortController();
    loading.current = control;
    try {
      const list = await tools.current.storage.list({ signal: control.signal });
      if (control.signal.aborted) return;
      now.current = { ...now.current, kept: list };
      setKept(list);
    } catch (error) {
      if (!control.signal.aborted) setLoadError(reasonOf(error, failedText));
    }
  }, [failedText]);
  useEffect(() => {
    void load();
    const controls = running.current;
    return () => {
      loading.current?.abort();
      /* Leaving the page stops what is still being sent. */
      for (const control of controls.values()) control.abort();
      for (const { preview } of now.current.uploads) if (preview) URL.revokeObjectURL(preview);
      now.current = { ...now.current, uploads: [] };
    };
  }, [load]);

  const send = async ({ id, file }: Upload) => {
    const control = new AbortController();
    running.current.set(id, control);
    patch(id, { state: 'sending' }, false);
    try {
      const saved = await tools.current.storage.upload(file, { signal: control.signal, onProgress: part => patch(id, { progress: Math.max(0, Math.min(1, part)) }, false) });
      if (control.signal.aborted) return;
      running.current.delete(id);
      put({ kept: [...(now.current.kept ?? []), saved], uploads: without(id) });
      announce(`${file.name}: ${uploadedText}`);
    } catch (error) {
      if (control.signal.aborted) return;
      running.current.delete(id);
      const reason = reasonOf(error, failedText);
      patch(id, { state: 'failed', error: reason });
      announce(`${file.name}: ${reason}`);
    }
    next();
  };
  const next = () => {
    for (const one of now.current.uploads.filter(({ state }) => state === 'waiting').slice(0, AT_ONCE - running.current.size)) void send(one);
  };
  return {
    kept,
    loadError,
    uploads,
    reload: () => {
      setLoadError(null);
      return load();
    },
    /** Files with an error are shown with it and not sent. */
    add: (files: readonly { file: File; error: string | null }[]) => {
      const added = files.map(({ file, error }): Upload => ({ id: ++lastId, file, progress: 0, state: error ? 'refused' : 'waiting', preview: !error && file.type.startsWith('image/') ? URL.createObjectURL(file) : null, ...(error ? { error } : {}) }));
      put({ uploads: [...now.current.uploads, ...added] });
      const refused = added.filter(one => one.error);
      if (refused.length) announce(refused.map(one => `${one.file.name}: ${one.error}`).join('. '));
      next();
    },
    /** Stops it when it is on its way. */
    drop: (id: number) => {
      running.current.get(id)?.abort();
      running.current.delete(id);
      put({ uploads: without(id) });
      next();
    },
    again: (id: number) => {
      patch(id, { state: 'waiting', progress: 0, error: undefined });
      next();
    },
    remove: async (attachment: Attachment) => {
      await tools.current.storage.remove?.(attachment);
      put({ kept: (now.current.kept ?? []).filter(({ id }) => id !== attachment.id) });
    },
  };
};
