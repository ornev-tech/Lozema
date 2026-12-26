/** @jsxImportSource react */
import { formatNumber, formatPercent } from '@lozema/core';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { IconButton } from '../actions/Button';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { useFieldLink } from './Field';

export type FileState = 'uploading' | 'done' | 'failed' | 'refused';
export interface UploadedFile<Result = unknown> {
  id: number;
  file: File;
  state: FileState;
  /** 0 to 1 */
  progress: number;
  /** What the server answered. */
  result?: Result;
  error?: string;
}

/* Not among the shared texts: every page loads those, and few pages limit the number of files. */
const TOO_MANY = { ar: 'العدد المسموح من الملفات #', en: 'At most # files are allowed' };

export interface FileUploadProps<Result> {
  /** As in the `accept` of a file input: `.pdf,image/*`. The server checks type and size again. */
  accept?: string | undefined;
  /** In bytes. */
  maxSize?: number | undefined;
  multiple?: boolean | undefined;
  /** With `multiple`: the most files at once. What is too much is refused with a reason. */
  maxFiles?: number | undefined;
  disabled?: boolean | undefined;
  /** Sends one file. Its answer is kept as `result`; an `Error` with a message for people is shown beside the file. */
  upload: (file: File, tools: { signal: AbortSignal; onProgress: (part: number) => void }) => Promise<Result>;
  /** All files with their state, after every change except progress. */
  onChange?: ((files: readonly UploadedFile<Result>[]) => void) | undefined;
}

/** Dropped files do not pass the browser's own filter. */
export const isAccepted = (file: { name: string; type: string }, accept: string | undefined): boolean => {
  const kinds = accept?.split(',').map(kind => kind.trim().toLowerCase()).filter(Boolean) ?? [];
  if (!kinds.length) return true;
  const [name, type] = [file.name.toLowerCase(), file.type.toLowerCase()];
  return kinds.some(kind => (kind.startsWith('.') ? name.endsWith(kind) : kind.endsWith('/*') ? type.startsWith(kind.slice(0, -1)) : type === kind));
};

const MB = 1_048_576;
let lastId = 0;

/** Attaches files by choosing or dropping them. Each one is sent at once and can be stopped, repeated or removed. */
export function FileUpload<Result>({ accept, maxSize, multiple = false, maxFiles = Infinity, disabled, upload, onChange }: FileUploadProps<Result>) {
  const reader = useReader();
  const texts = useTexts();
  const { aria } = useFieldLink();
  const [files, setFiles] = useState<readonly UploadedFile<Result>[]>([]);
  const [isOver, setOver] = useState(false);
  const [news, setNews] = useState('');
  /* The newest list, for answers that arrive later. */
  const current = useRef(files);
  const running = useRef(new Map<number, AbortController>());
  const input = useRef<HTMLInputElement>(null);
  const megabytes = (bytes: number) => `${formatNumber(bytes / MB, reader, { maximumFractionDigits: bytes < MB / 10 ? 3 : 1 })} ${texts.megabytes}`;

  const put = (next: readonly UploadedFile<Result>[], tell = true) => {
    current.current = next;
    setFiles(next);
    if (tell) onChange?.(next);
  };
  const patch = (id: number, change: Partial<UploadedFile<Result>>, tell = true) => put(current.current.map(f => (f.id === id ? { ...f, ...change } : f)), tell);

  const send = async ({ id, file }: UploadedFile<Result>) => {
    const control = new AbortController();
    running.current.set(id, control);
    try {
      const result = await upload(file, { signal: control.signal, onProgress: part => patch(id, { progress: Math.max(0, Math.min(1, part)) }, false) });
      if (control.signal.aborted) return;
      patch(id, { state: 'done', progress: 1, result });
      setNews(`${file.name}: ${texts.uploaded}`);
    } catch (error) {
      if (control.signal.aborted) return;
      const reason = error instanceof Error && error.message ? error.message : texts.uploadFailed;
      patch(id, { state: 'failed', error: reason });
      setNews(`${file.name}: ${reason}`);
    } finally {
      running.current.delete(id);
    }
  };
  const add = (chosen: Iterable<File>) => {
    const free = maxFiles - (multiple ? current.current.filter(f => f.state !== 'refused').length : 0);
    const added = [...chosen].slice(0, multiple ? undefined : 1).map((file, at): UploadedFile<Result> => {
      const error = !isAccepted(file, accept) ? texts.wrongType : maxSize !== undefined && file.size > maxSize ? texts.tooBig.replace('#', megabytes(maxSize)) : at >= free ? TOO_MANY[reader.language].replace('#', formatNumber(maxFiles, reader)) : null;
      return { id: ++lastId, file, progress: 0, state: error ? 'refused' : 'uploading', ...(error ? { error } : {}) };
    });
    if (!added.length) return;
    if (!multiple) for (const control of running.current.values()) control.abort();
    put(multiple ? [...current.current, ...added] : added);
    const refused = added.filter(f => f.error);
    if (refused.length) setNews(refused.map(f => `${f.file.name}: ${f.error}`).join('. '));
    for (const file of added) if (file.state === 'uploading') void send(file);
  };
  const remove = (id: number) => {
    running.current.get(id)?.abort();
    put(current.current.filter(f => f.id !== id));
    input.current?.focus();
  };
  /* Leaving the page stops what is still being sent. */
  useEffect(() => {
    const controls = running.current;
    return () => {
      for (const control of controls.values()) control.abort();
    };
  }, []);

  const over = (event: DragEvent, state: boolean) => {
    event.preventDefault();
    setOver(state && !disabled);
  };
  return (
    <>
      <div
        className={classes('lz-drop', isOver && 'lz-drop-over')}
        onDragOver={event => over(event, true)}
        onDragLeave={event => over(event, false)}
        onDrop={event => {
          over(event, false);
          if (!disabled) add(event.dataTransfer.files);
        }}
      >
        <Icon name="file" />
        <p>{texts.dropHere}</p>
        <label className="lz-btn lz-btn-file">
          <Icon name="upload" />
          <span>{multiple ? texts.chooseFiles : texts.chooseFile}</span>
          <input
            {...aria}
            ref={input}
            type="file"
            className="lz-sr"
            accept={accept}
            multiple={multiple}
            disabled={disabled}
            onChange={event => {
              add([...(event.target.files ?? [])]);
              /* so that the same file can be chosen again */
              event.target.value = '';
            }}
          />
        </label>
      </div>
      {files.length ? (
        <ul className="lz-files">
          {files.map(entry => (
            <li key={entry.id}>
              <Icon name={entry.state === 'done' ? 'done' : 'file'} />
              <bdi className="lz-clip">{entry.file.name}</bdi>
              <span className="lz-file-tools">
                {entry.state === 'failed' ? (
                  <IconButton
                    icon="refresh"
                    label={texts.uploadAgain.replace('#', entry.file.name)}
                    onClick={() => {
                      const again: UploadedFile<Result> = { id: entry.id, file: entry.file, state: 'uploading', progress: 0 };
                      put(current.current.map(f => (f.id === entry.id ? again : f)));
                      void send(again);
                    }}
                  />
                ) : null}
                <IconButton
                  icon={entry.state === 'uploading' ? 'x' : 'trash'}
                  label={(entry.state === 'uploading' ? texts.stopUpload : texts.removeItem).replace('#', entry.file.name)}
                  onClick={() => remove(entry.id)}
                  onKeyDown={event => {
                    if (event.key === 'Delete') remove(entry.id);
                  }}
                />
              </span>
              {entry.state === 'uploading' ? (
                <>
                  <div className="lz-bar" aria-hidden="true" style={{ '--lz-value': `${entry.progress * 100}%` }} />
                  <progress className="lz-sr" aria-label={entry.file.name} max={100} value={Math.round(entry.progress * 100)} aria-valuetext={formatPercent(entry.progress, reader)} />
                </>
              ) : entry.error ? (
                <span className="lz-field-error">
                  <Icon name="stop" />
                  <span>{entry.error}</span>
                </span>
              ) : (
                <span className="lz-field-hint">
                  <bdi>{megabytes(entry.file.size)}</bdi> · {texts.uploaded}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <output className="lz-sr">{news}</output>
    </>
  );
}
