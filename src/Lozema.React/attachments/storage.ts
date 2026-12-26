import type { Language } from '@lozema/core';
import { wordsOf } from './words';

/** What a person may do with the attachments. This only hides the buttons: the server checks each request again. */
export interface AttachmentRights {
  add: boolean;
  download: boolean;
  remove: boolean;
}
export interface Attachment {
  id: string;
  /** The name of the file. */
  name: string;
  /** In bytes. */
  size: number;
  /** As the server found it by the content, such as `image/png`. Images and PDF files can be shown in the page. */
  type: string;
  /** A small picture of it. */
  thumbnail?: string | undefined;
  addedBy?: string | undefined;
  addedAt?: string | Date | undefined;
  /** Where one file differs from the rights for all of them. */
  can?: Partial<Omit<AttachmentRights, 'add'>> | undefined;
}
/** Where the files are kept. An `Error` with a message for people is shown beside the file it is about. */
export interface AttachmentStorage {
  list: (tools: { signal: AbortSignal }) => Promise<readonly Attachment[]>;
  /** Sends one file and answers with what was kept. `onProgress` takes 0 to 1. */
  upload: (file: File, tools: { signal: AbortSignal; onProgress: (part: number) => void }) => Promise<Attachment>;
  /** Without it nothing can be deleted. */
  remove?: ((attachment: Attachment) => Promise<unknown>) | undefined;
  /** The address of the file. It is asked for at the moment of the press, so it may be one that soon expires. */
  address: (attachment: Attachment, purpose: 'view' | 'download') => string | Promise<string>;
}

export interface ServerStorageOptions {
  /** `GET` answers with the list and `POST` takes one file as `file`. `DELETE` and `GET` of `<url>/<id>` are for one attachment. */
  url: string;
  /** The language of the messages. */
  language: Language;
  /** Sent with each request that changes something, such as the token against forged requests. */
  headers?: (() => Record<string, string>) | undefined;
}

/** Keeps the files on a server with four plain addresses. For another one, write the four functions of `AttachmentStorage`. */
export const serverStorage = ({ url, language, headers }: ServerStorageOptions): AttachmentStorage => {
  const words = wordsOf(language);
  /* Only a `message` that the server wrote for people, never the text of a failure. */
  const problem = (status: number, answer: unknown) => {
    const message = typeof answer === 'object' && answer !== null && 'message' in answer && typeof answer.message === 'string' ? answer.message : '';
    return new Error(message || (status === 0 ? words.noConnection : status === 401 || status === 403 ? words.notAllowed : status === 413 ? words.tooLarge : words.refused));
  };
  const parse = (text: string): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };
  const ask = async (address: string, init: RequestInit) => {
    const answer = await fetch(address, { ...init, credentials: 'same-origin' }).catch((error: unknown) => {
      throw init.signal?.aborted ? error : problem(0, null);
    });
    const body = parse(await answer.text());
    if (!answer.ok) throw problem(answer.status, body);
    return body;
  };
  const one = (id: string) => `${url}/${encodeURIComponent(id)}`;
  return {
    list: async ({ signal }) => {
      const answer = await ask(url, { signal, headers: { accept: 'application/json' } });
      if (!Array.isArray(answer)) throw problem(500, null);
      return answer as Attachment[];
    },
    /* Not `fetch`: it does not tell how much was sent. */
    upload: (file, { signal, onProgress }) => new Promise((done, fail) => {
      const request = new XMLHttpRequest();
      request.open('POST', url);
      for (const [name, value] of Object.entries(headers?.() ?? {})) request.setRequestHeader(name, value);
      request.setRequestHeader('accept', 'application/json');
      request.upload.addEventListener('progress', event => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      });
      request.addEventListener('error', () => fail(problem(0, null)));
      request.addEventListener('abort', () => fail(problem(0, null)));
      request.addEventListener('load', () => {
        const answer = parse(request.responseText);
        if (request.status >= 200 && request.status < 300 && typeof answer === 'object' && answer !== null && 'id' in answer) done(answer as Attachment);
        else fail(problem(request.status, answer));
      });
      signal.addEventListener('abort', () => request.abort(), { once: true });
      const form = new FormData();
      form.set('file', file);
      request.send(form);
    }),
    remove: ({ id }) => ask(one(id), { method: 'DELETE', headers: { accept: 'application/json', ...headers?.() } }),
    address: ({ id }, purpose) => (purpose === 'download' ? `${one(id)}?download=1` : one(id)),
  };
};
