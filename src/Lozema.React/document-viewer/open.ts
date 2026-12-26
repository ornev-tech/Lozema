import type { Content } from './office/model';
import { readExcel } from './office/excel';
import { readPowerPoint } from './office/powerpoint';
import { readCsv, readLetters } from './office/text';
import { readWord } from './office/word';
import { openZip, UnreadableDocument } from './office/zip';

export type DocumentKind = 'pdf' | 'image' | 'text' | 'table' | 'word' | 'excel' | 'powerpoint';
const ENDINGS: Record<string, DocumentKind> = { pdf: 'pdf', png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image', txt: 'text', md: 'text', log: 'text', json: 'text', xml: 'text', csv: 'table', tsv: 'table', docx: 'word', xlsx: 'excel', pptx: 'powerpoint' };
/** What the name says comes first: servers send Markdown and CSV as plain text. */
export const kindOf = (name: string, type = ''): DocumentKind | null =>
  ENDINGS[/\.([a-z0-9]+)$/iu.exec(name)?.[1]?.toLowerCase() ?? ''] ?? (type === 'application/pdf' ? 'pdf' : type.startsWith('image/') ? 'image' : type === 'text/csv' ? 'table' : type.startsWith('text/') && type !== 'text/html' ? 'text' : type.endsWith('wordprocessingml.document') ? 'word' : type.endsWith('spreadsheetml.sheet') ? 'excel' : type.endsWith('presentationml.presentation') ? 'powerpoint' : null);

export type Problem = 'broken' | 'tooLarge' | 'noConnection' | 'denied' | 'gone' | 'refused';
export class DocumentProblem extends Error {
  readonly problem: Problem;
  constructor(problem: Problem) {
    super(problem);
    this.problem = problem;
  }
}
export type Opened = { view: 'pdf' | 'image'; src: string } | { view: 'content'; content: Content };

/* The first part of a text is enough to look at. */
const MAX_TEXT = 512 * 1024;

/** The bytes, up to a limit. A text is cut there, and any other file is too large. */
const fetchBytes = async (src: string | Blob, limit: number, canCut: boolean, isAgain: boolean, signal: AbortSignal): Promise<{ bytes: Uint8Array<ArrayBuffer>; isCut: boolean }> => {
  let body: ReadableStream<Uint8Array> | null;
  if (typeof src === 'string') {
    const answer = await fetch(src, { credentials: 'same-origin', cache: isAgain ? 'reload' : 'default', signal }).catch((error: unknown) => {
      throw signal.aborted ? error : new DocumentProblem('noConnection');
    });
    if (!answer.ok) throw new DocumentProblem(answer.status === 401 || answer.status === 403 ? 'denied' : answer.status === 404 || answer.status === 410 ? 'gone' : 'refused');
    ({ body } = answer);
  } else body = src.stream();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = body?.getReader();
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- one piece comes after the other
    const next = await reader?.read().catch((error: unknown) => {
      /* The connection ended in the middle, or a file on this device was changed since it was chosen. */
      throw signal.aborted ? error : new DocumentProblem('noConnection');
    });
    if (!next || next.done) break;
    chunks.push(next.value);
    size += next.value.length;
    if (size > limit) {
      void reader?.cancel();
      if (!canCut) throw new DocumentProblem('tooLarge');
      break;
    }
  }
  const bytes = new Uint8Array(Math.min(size, limit));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk.subarray(0, bytes.length - at), at);
    at += Math.min(chunk.length, bytes.length - at);
  }
  return { bytes, isCut: size > limit };
};

/** Opens a file in the browser. `isAgain` passes over what the browser kept of a try that failed. `keep` gets each address that has to be given back when the reader leaves. */
export const openDocument = async (src: string | Blob, kind: DocumentKind, name: string, maxSize: number, isAgain: boolean, signal: AbortSignal, keep: (url: string) => void): Promise<Opened> => {
  if (kind === 'pdf' || kind === 'image') {
    if (typeof src === 'string') return { view: kind, src };
    const url = URL.createObjectURL(src);
    keep(url);
    return { view: kind, src: url };
  }
  if (kind === 'text' || kind === 'table') {
    const { bytes, isCut } = await fetchBytes(src, MAX_TEXT, true, isAgain, signal);
    const text = readLetters(bytes);
    return { view: 'content', content: kind === 'text' ? { kind: 'text', text, isCut } : { kind: 'sheets', sheets: [readCsv(text, name, isCut)] } };
  }
  const { bytes } = await fetchBytes(src, maxSize, false, isAgain, signal);
  try {
    const { content, urls } = await { word: readWord, excel: readExcel, powerpoint: readPowerPoint }[kind](openZip(bytes.buffer));
    for (const url of urls) keep(url);
    return { view: 'content', content };
  } catch (error) {
    /* Whatever such a file does to its reader, the person can still download it. */
    if (error instanceof UnreadableDocument || error instanceof RangeError || error instanceof TypeError || error instanceof URIError) throw new DocumentProblem('broken');
    throw error;
  }
};
