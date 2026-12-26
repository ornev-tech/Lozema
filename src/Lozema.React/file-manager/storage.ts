import type { Language } from '@lozema/core';
import { problemText } from './words';

/** What this person may do with one entry. This only hides the actions: the server checks each request again. */
export interface EntryRights {
  download?: boolean | undefined;
  rename?: boolean | undefined;
  move?: boolean | undefined;
  remove?: boolean | undefined;
}
export interface FileEntry {
  id: string;
  name: string;
  isFolder: boolean;
  /** In bytes. A folder has none. */
  size?: number | undefined;
  /** As the server found it by the content, such as `image/png`. */
  type?: string | undefined;
  changedAt?: string | undefined;
  changedBy?: string | undefined;
  thumbnail?: string | undefined;
  /** What is not named is allowed. */
  can?: EntryRights | undefined;
}
export interface FolderContent {
  /** From the top down to the folder itself. Empty at the top. */
  path: readonly { id: string; name: string }[];
  entries: readonly FileEntry[];
  can: { addFiles: boolean; addFolders: boolean };
}
/** Where the files are kept. `null` is the top. An `Error` with a message for people is shown as it is. */
export interface FileStorage {
  open: (folder: string | null, tools: { signal: AbortSignal }) => Promise<FolderContent>;
  /** Sends one file. `onProgress` takes 0 to 1. */
  upload: (file: File, folder: string | null, tools: { signal: AbortSignal; onProgress: (part: number) => void }) => Promise<{ id: string }>;
  addFolder: (name: string, folder: string | null) => Promise<unknown>;
  rename: (entry: FileEntry, name: string) => Promise<unknown>;
  move: (entry: FileEntry, folder: string | null) => Promise<unknown>;
  remove: (entry: FileEntry) => Promise<unknown>;
  /** The address of a file. It is asked for at the moment of the press, so it may be one that soon expires. */
  address: (entry: FileEntry, purpose: 'view' | 'download') => string | Promise<string>;
}

export interface ServerFilesOptions {
  /** Where `MapLozemaFiles` answers, such as `/files`. */
  url: string;
  /** The language of the messages. */
  language: Language;
  /** Sent with each request that changes something: the token against forged requests. */
  headers: () => Record<string, string>;
}

/** Keeps the files on a server with `MapLozemaFiles` of Lozema.AspNetCore, or with the same addresses. */
export const serverFiles = ({ url, language, headers }: ServerFilesOptions): FileStorage => {
  /* Only codes are taken from the answer. The words are chosen here, so no text of a server failure reaches people. */
  const problem = (status: number, answer: unknown) => {
    const code = typeof answer === 'object' && answer !== null && 'code' in answer ? String(answer.code) : '';
    return new Error(problemText(language, code || (status === 0 ? 'offline' : status === 401 || status === 403 ? 'denied' : status === 404 ? 'missing' : status === 413 ? 'tooLarge' : 'failed')));
  };
  const parse = (text: string): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };
  const ask = async (address: string, method: string, body?: unknown, signal?: AbortSignal) => {
    const answer = await fetch(`${url}${address}`, {
      method, credentials: 'same-origin', signal: signal ?? null, body: body === undefined ? null : JSON.stringify(body),
      headers: { accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(method === 'GET' ? {} : headers()) },
    }).catch((error: unknown) => {
      throw signal?.aborted ? error : problem(0, null);
    });
    const content = parse(await answer.text());
    if (!answer.ok) throw problem(answer.status, content);
    return content;
  };
  const one = (id: string) => `/${encodeURIComponent(id)}`;
  const at = (folder: string | null) => (folder === null ? '' : `?folder=${encodeURIComponent(folder)}`);
  return {
    open: async (folder, { signal }) => {
      const answer = await ask(at(folder), 'GET', undefined, signal);
      if (typeof answer !== 'object' || answer === null || !('entries' in answer)) throw problem(500, null);
      return answer as FolderContent;
    },
    /* Not `fetch`: it does not tell how much was sent. */
    upload: (file, folder, { signal, onProgress }) => new Promise((done, fail) => {
      const request = new XMLHttpRequest();
      request.open('POST', `${url}/files${at(folder)}`);
      for (const [name, value] of Object.entries({ accept: 'application/json', ...headers() })) request.setRequestHeader(name, value);
      request.upload.addEventListener('progress', event => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      });
      for (const kind of ['error', 'abort']) request.addEventListener(kind, () => fail(problem(0, null)));
      request.addEventListener('load', () => {
        const answer = parse(request.responseText);
        if (request.status >= 200 && request.status < 300 && typeof answer === 'object' && answer !== null && 'id' in answer) done(answer as { id: string });
        else fail(problem(request.status, answer));
      });
      signal.addEventListener('abort', () => request.abort(), { once: true });
      const form = new FormData();
      form.set('file', file);
      request.send(form);
    }),
    addFolder: (name, folder) => ask('/folders', 'POST', { name, folder }),
    rename: ({ id }, name) => ask(one(id), 'PATCH', { name }),
    move: ({ id }, folder) => ask(`${one(id)}/move`, 'POST', { folder }),
    remove: ({ id }) => ask(one(id), 'DELETE'),
    address: ({ id }, purpose) => `${url}${one(id)}/content${purpose === 'download' ? '?download=true' : ''}`,
  };
};
