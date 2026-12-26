import { press, set } from '../shared.ts';
import type { Framework } from './framework.ts';
import { say } from './texts.ts';

const pressable = new WeakSet<Element>();
let count = 0;

/* Something that only the mouse could use becomes a button. */
function button(node: HTMLElement): void {
  set(node, 'role', 'button');
  if (!node.hasAttribute('tabindex')) set(node, 'tabindex', '0');
  if (pressable.has(node)) return;
  pressable.add(node);
  node.addEventListener('keydown', press);
}

export const captionOf = (part: Element) => part.closest('.field')?.querySelector<HTMLElement>('.caption') ?? null;
/** The words of a caption without the star of a required field. */
export const nameOf = (caption: Element | null) => [...(caption?.childNodes ?? [])].filter(n => n.nodeName !== 'SUP').map(n => n.textContent).join('').trim();

/** The hint of a definition stands below the field. The framework shows it only to a mouse that rests on the caption. */
function showHint(field: HTMLElement, caption: HTMLElement, control: HTMLElement): void {
  const hint = caption.title.trim();
  if (!hint || hint === nameOf(caption)) return;
  let line = field.querySelector<HTMLElement>(':scope > .lz-field-hint');
  if (!line) {
    line = document.createElement('div');
    line.className = 'lz-field-hint';
    line.id = `${control.id}-hint`;
    const place = field.querySelector(':scope > .vx');
    if (place) place.before(line);
    else field.append(line);
  }
  line.textContent = hint;
  caption.removeAttribute('title');
  const ids = control.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
  if (!ids.includes(line.id)) set(control, 'aria-describedby', [line.id, ...ids].join(' '));
}

function describeField(field: HTMLElement): void {
  const caption = field.querySelector<HTMLLabelElement>(':scope > label.caption');
  const control = caption?.htmlFor ? document.getElementById(caption.htmlFor) : null;
  if (!caption || !control || !field.contains(control)) return;
  showHint(field, caption, control);
  /* After a try to save, the framework marks a wrong field only by a class. */
  set(control, 'aria-invalid', control.classList.contains('error') ? 'true' : null);

  const star = caption.querySelector('sup');
  const typed = control.matches('input, select, textarea');
  if (typed) set(control, 'aria-required', star ? 'true' : null);

  if (!star) return;
  star.id ||= `${control.id}-required`;
  set(star, 'role', 'img');
  set(star, 'aria-label', say(star, 'required'));
  set(star, 'aria-hidden', typed ? 'true' : null);
}

/** A list hides the field of the form and puts its own one in front, which knows nothing of the name, the hint and the error. */
function describeList(list: HTMLElement): void {
  const control = document.getElementById(list.id.slice('s2id_'.length));
  const caption = control && document.querySelector<HTMLElement>(`label[for="${CSS.escape(control.id)}"]:not(.select2-offscreen)`);
  const front = list.querySelector<HTMLElement>('.select2-focusser, .select2-choices .select2-input');
  if (!control || !caption || !front) return;
  /* Otherwise the field is read twice. */
  set(control, 'aria-hidden', 'true');
  set(front, 'aria-describedby', control.getAttribute('aria-describedby'));
  const chosen = list.querySelector('.select2-chosen');
  if (!chosen) {
    for (const name of ['aria-invalid', 'aria-required']) set(front, name, control.getAttribute(name));
    return;
  }
  /* The choice is a link, which can be neither required nor wrong: its name says the first, the message the second. */
  caption.id ||= `lz-caption-${++count}`;
  const choice = list.querySelector('.select2-choice')!;
  set(choice, 'aria-disabled', list.classList.contains('select2-container-disabled') ? 'true' : null);
  for (const part of [front, choice]) set(part, 'aria-labelledby', [caption.id, chosen.id, caption.querySelector('sup')?.id].filter(Boolean).join(' '));
}

function describeCategory(title: HTMLElement): void {
  const category = title.parentElement!;
  title.id ||= `lz-section-${++count}`;
  set(category, 'role', 'group');
  set(category, 'aria-labelledby', title.id);
  if (!category.classList.contains('collapsible')) return;
  button(title);
  for (const icon of title.querySelectorAll('i')) set(icon, 'aria-hidden', 'true');
  set(title, 'aria-expanded', String(!category.classList.contains('collapsed')));
}

/** What to repair, by selector. Each step may run again and again on the same part. */
export const steps = ({ tryGetWidget }: Framework): [selector: string, step: (part: HTMLElement) => void][] => [
  ['.field', describeField],
  ['.select2-container[id^="s2id_"]', describeList],
  /* The framework calls this text field a button, which a text field may not be. */
  ['.select2-focusser[role="button"]', part => {
    set(part, 'role', 'combobox');
    set(part, 'aria-haspopup', 'listbox');
  }],
  ['.select2-focusser', part => set(part, 'aria-expanded', String(part.closest('.select2-container')!.classList.contains('select2-dropdown-open')))],
  ['.category > .category-title', describeCategory],
  ['.ui-datepicker-trigger', part => set(part, 'aria-label', say(part, 'calendar', nameOf(captionOf(part))))],
  ['.inplace-button', part => {
    if (!part.matches('button')) button(part);
    if (!part.matches('.inplace-now')) return;
    set(part, 'aria-label', say(part, 'now', nameOf(captionOf(part))));
    set(part, 'title', say(part, 'now'));
  }],
  ['.select2-search-choice', part => {
    const mark = part.querySelector('.select2-search-choice-close');
    if (!mark) return;
    set(mark, 'role', 'button');
    set(mark, 'aria-label', say(part, 'remove', part.firstElementChild?.textContent?.trim()));
  }],
  ['[aria-activedescendant="undefined"]', part => part.removeAttribute('aria-activedescendant')],
  ['.tool-button', part => set(part, 'aria-disabled', part.classList.contains('disabled') ? 'true' : null)],
  /* The number keys of a phone have no minus sign. */
  ['.decimalQ:not([inputmode]), .integerQ:not([inputmode])', part => {
    const options = tryGetWidget?.(part)?.options;
    if (options && !options.allowNegatives && !(Number(options.minValue) < 0)) set(part, 'inputmode', part.matches('.decimalQ') ? 'decimal' : 'numeric');
  }],
];
