/* What the page and the frame of the playground tell each other. Both are pages of this site. */
import type { Plain } from './page-data';

/** Something that the frame can do to the first control of the example, with a real event of the browser. */
export const actions = ['click', 'focus', 'leave', 'Enter', 'Escape', 'ArrowDown'] as const;
export type Action = (typeof actions)[number];
export type FromFrame =
  /** An event of the component. */
  | { kind: 'event'; name: string; sent: string }
  /** Lists and records that the example gives, as far as they can be written down. */
  | { kind: 'given'; data: Record<string, Plain> };
export type ToFrame =
  | { kind: 'do'; action: Action }
  /** Values of design tokens for this frame, by their names: `--lozema-accent`. Each message replaces the one before. The theme editor sends them. */
  | { kind: 'tokens'; values: Readonly<Record<string, string>> };

const PRE = 'lozema-library';
export const post = (to: Window, message: FromFrame | ToFrame) => to.postMessage({ [PRE]: message }, location.origin);
/** Hears only what this site says, and only from the window that is asked for. */
export const hear = <Message extends FromFrame | ToFrame>(from: () => Window | null | undefined, take: (message: Message) => void) => {
  const listen = (event: MessageEvent<unknown>) => {
    const { data } = event;
    if (event.origin !== location.origin || event.source !== from() || typeof data !== 'object' || data === null || !(PRE in data)) return;
    take((data as Record<string, Message>)[PRE]!);
  };
  window.addEventListener('message', listen);
  return () => window.removeEventListener('message', listen);
};

const MOST = 400;
/** What came with an event, in words. An event of the browser is told by its kind, a file by its name. */
export const inWords = (sent: readonly unknown[]): string => {
  const one = (_: string, value: unknown): unknown => {
    if (typeof value === 'function') return 'ƒ';
    if (value instanceof File) return `File ${value.name}`;
    if (value instanceof Element) return `<${value.localName}>`;
    if (typeof value === 'object' && value !== null && 'nativeEvent' in value) return `${(value as unknown as Event).type} event`;
    return value instanceof Event ? `${value.type} event` : value;
  };
  const text = sent.map(value => {
    try {
      return JSON.stringify(value, one) ?? 'undefined';
    } catch {
      return typeof value;
    }
  }).join(', ');
  return text.length > MOST ? `${text.slice(0, MOST)}…` : text;
};

const isPlain = (value: unknown): value is Plain => value === null || ['string', 'number', 'boolean'].includes(typeof value) || (Array.isArray(value) ? value.every(isPlain) : typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype && !('$$typeof' in value!) && Object.values(value!).every(one => one === undefined || isPlain(one)));
/** Those of the properties that are nothing but data. */
export const plainOf = (props: Readonly<Record<string, unknown>>): Record<string, Plain> => Object.fromEntries(Object.entries(props).filter((one): one is [string, Plain] => typeof one[1] === 'object' && one[1] !== null && isPlain(one[1])));
