import { useCallback, useEffect, useRef, useState } from 'react';
import type { FileStorage, FolderContent } from './storage';

/** The content of one folder. While another one loads, the last one stays, so that the page does not jump. */
export const useFolder = (storage: FileStorage, folder: string | null) => {
  const [content, setContent] = useState<{ folder: string | null; round: number; found: FolderContent } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const tools = useRef(storage);
  useEffect(() => {
    tools.current = storage;
  });
  useEffect(() => {
    const control = new AbortController();
    void (async () => {
      try {
        const found = await tools.current.open(folder, { signal: control.signal });
        if (control.signal.aborted) return;
        setContent({ folder, round, found });
        setError(null);
      } catch (reason) {
        if (!control.signal.aborted) setError(reason instanceof Error ? reason.message : '');
      }
    })();
    return () => control.abort();
  }, [folder, round]);
  return { content: content?.found ?? null, isLoading: error === null && (content === null || content.folder !== folder || content.round !== round), error, reload: useCallback(() => setRound(before => before + 1), []) };
};
