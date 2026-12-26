import type { ReactNode } from 'react';
import type { FormError, MessageTone } from '../index';

/** An error of a form is one too, so the list of `ErrorSummary` can be given as it is. */
export interface PageMessage extends FormError {
  /** Needed only when two messages say the same about the same field. */
  id?: string | undefined;
  /** An error, unless something else is said. */
  tone?: MessageTone | undefined;
  /** Where it belongs, such as a tab or a line: "Prices", "Line 3". */
  place?: string | undefined;
  /** What to do about it, or what happened exactly. It opens below the message. */
  details?: ReactNode;
  /** The page of a record that the message is about. A message with a field leads to the field. */
  href?: string | undefined;
}

/** The worst first. */
export const TONES = ['danger', 'warning', 'info', 'success'] as const satisfies readonly MessageTone[];
export const toneOf = (message: PageMessage): MessageTone => message.tone ?? 'danger';
export const keyOf = (message: PageMessage): string => message.id ?? `${toneOf(message)} ${message.fieldId ?? ''} ${message.message}`;

/** The worst first, and else in the order they were given. What the page and the server both say stands once. */
export const inOrder = (messages: readonly PageMessage[]): PageMessage[] => {
  const known = new Map<string, PageMessage>();
  for (const message of messages) if (!known.has(keyOf(message))) known.set(keyOf(message), message);
  return [...known.values()].toSorted((a, b) => TONES.indexOf(toneOf(a)) - TONES.indexOf(toneOf(b)));
};

/** What the messages say about one field, for its `Field`: `<Field id="Price" {...fieldMessage(messages, 'Price')}>`. */
export const fieldMessage = (messages: readonly PageMessage[], fieldId: string): { error: string | undefined; warning: string | undefined } => {
  const find = (tone: MessageTone) => messages.find(one => one.fieldId === fieldId && toneOf(one) === tone)?.message;
  return { error: find('danger'), warning: find('warning') };
};
