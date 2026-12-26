/* Does what a person would do to reach a state: presses, types, points, chooses a file. Only the frame of one state does this, see states.mjs. */
import { force } from './forced';
import type { Act } from './page-data';

const MOST_MS = 4000;
const pause = (ms: number) => new Promise(done => setTimeout(done, ms));
/** What is asked for may still have to open. Of several the one that can be seen. */
const find = async (where: string, signal: AbortSignal): Promise<HTMLElement | null> => {
  for (let waited = 0; waited < MOST_MS && !signal.aborted; waited += 50) {
    const found = [...document.querySelectorAll<HTMLElement>(where)].find(one => one.matches('input[type=file]') || one.checkVisibility());
    if (found) return found;
    await pause(50);
  }
  return null;
};

const type = (field: HTMLInputElement, text: string) => {
  field.focus();
  /* A field keeps its old value for itself until the value is set as the browser sets it. */
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, text);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
};
const choose = (field: HTMLInputElement, names: readonly string[]) => {
  const files = new DataTransfer();
  for (const name of names) files.items.add(new File([new Uint8Array(1200)], name, { type: name.endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : `image/${name.endsWith('.png') ? 'png' : 'jpeg'}` }));
  field.files = files.files;
  field.dispatchEvent(new Event('change', { bubbles: true }));
};
const point = (at: HTMLElement) => {
  for (const kind of ['pointerover', 'pointerenter', 'pointermove']) at.dispatchEvent(new PointerEvent(kind, { bubbles: kind !== 'pointerenter', pointerType: 'mouse' }));
  at.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
};
/* Holds it a little further on, as a finger that has not let go. */
const pull = (at: HTMLElement, by: number) => {
  /* No real pointer is down that could be captured. */
  at.setPointerCapture = () => {};
  const { left, top, width, height } = at.getBoundingClientRect();
  const from = { clientX: left + width / 2, clientY: top + height / 2 };
  for (const [kind, step] of [['pointerdown', 0], ['pointermove', by]] as const) at.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', clientX: from.clientX + step, clientY: from.clientY + step }));
};

const run = async ([kind, where = '', ...more]: Act, signal: AbortSignal) => {
  if (kind === 'paper') {
    for (const sheet of document.querySelectorAll<HTMLLinkElement>('link[media=print]')) sheet.media = 'all';
    return;
  }
  if (kind === 'clipboard') {
    /* The clipboard of the reader is left alone, and both answers can be seen. */
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { if (where === 'fails') throw new Error('refused'); } } });
    return;
  }
  const at = await find(where, signal);
  if (!at || signal.aborted || kind === 'see') return;
  if (kind === 'press') {
    at.focus();
    at.click();
  } else if (kind === 'focus') at.focus();
  else if (kind === 'leave') at.blur();
  else if (kind === 'hover') force(at.parentElement!, 'hover', at);
  else if (kind === 'point') point(at);
  else if (kind === 'pull') pull(at, Number(more[0]));
  else if (kind === 'type') type(at as HTMLInputElement, more[0] ?? '');
  else if (kind === 'key') for (const event of ['keydown', 'keyup']) at.dispatchEvent(new KeyboardEvent(event, { key: more[0] ?? '', bubbles: true, cancelable: true }));
  else if (kind === 'file') choose(at as HTMLInputElement, more);
};

export const act = async (all: readonly Act[], signal: AbortSignal) => {
  for (const one of all) {
    if (signal.aborted) return;
    await run(one, signal);
    /* The page answers before the next step. */
    await pause(60);
  }
};
