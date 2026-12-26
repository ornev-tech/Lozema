import { formatDate, formatNumber, parseDate, parseNumber, withoutDirectionMarks } from '@lozema/core';
import type { EditedColumn, Item } from './framework.ts';

/** How the cells of one column are edited. */
export interface CellEdit {
  kind: 'text' | 'number' | 'date' | 'choice';
  required?: boolean;
  /** For `choice`. */
  items?: readonly { value: string | number; text: string }[];
  /** For `number`: the most decimals. */
  decimals?: number;
  min?: number;
  max?: number;
  maxLength?: number;
  /** One more rule. It returns what is wrong, in the language of the page. The server checks again. */
  check?: (value: unknown, item: Item) => string | null;
}
export type Language = 'ar' | 'en';

const words = {
  ar: { required: 'اكتب قيمة.', number: 'اكتب رقمًا.', decimals: 'المسموح # من الأرقام بعد العلامة.', min: 'أقل قيمة #.', max: 'أكبر قيمة #.', date: 'اكتب تاريخًا مثل #.', long: 'المسموح # حرفًا على الأكثر.' },
  en: { required: 'Enter a value.', number: 'Enter a number.', decimals: 'Up to # decimals are allowed.', min: 'The least is #.', max: 'The most is #.', date: 'Enter a date such as #.', long: 'At most # characters are allowed.' },
};

/** The value that was typed, or what is wrong with it. */
export function readCell(typed: string, edit: CellEdit, item: Item, language: Language): { value: unknown } | { problem: string } {
  const w = words[language];
  const reader = { language };
  const show = (number: number) => formatNumber(number, reader, { maximumFractionDigits: 10 });
  const plain = withoutDirectionMarks(typed).trim();
  if (!plain) return edit.required ? { problem: w.required } : { value: null };
  let value: unknown = plain;
  if (edit.kind === 'number') {
    const number = parseNumber(plain);
    if (number === null) return { problem: w.number };
    if (edit.decimals !== undefined && Number(number.toFixed(edit.decimals)) !== number) return { problem: w.decimals.replace('#', show(edit.decimals)) };
    if (edit.min !== undefined && number < edit.min) return { problem: w.min.replace('#', show(edit.min)) };
    if (edit.max !== undefined && number > edit.max) return { problem: w.max.replace('#', show(edit.max)) };
    value = number;
  } else if (edit.kind === 'date') {
    value = parseDate(plain);
    if (value === null) return { problem: w.date.replace('#', formatDate('2026-12-22', reader)) };
  } else if (edit.kind === 'choice') value = edit.items?.find(one => String(one.value) === plain)?.value ?? null;
  else if (edit.maxLength !== undefined && plain.length > edit.maxLength) return { problem: w.long.replace('#', show(edit.maxLength)) };
  const problem = edit.check?.(value, item);
  return problem ? { problem } : { value };
}

interface EditorArgs { container: HTMLElement; column: EditedColumn; item: Item }
interface OpenEditor {
  focus(): void;
  destroy(): void;
  loadValue(item: Item): void;
  isValueChanged(): boolean;
  validate(): { valid: boolean; msg?: string };
  serializeValue(): unknown;
  applyValue(item: Item, value: unknown): void;
}

/** An editor class as the grid of the framework expects it. */
export function editorOf(edit: CellEdit, language: Language, wide: string): new (args: EditorArgs) => OpenEditor {
  return class CellEditor {
    readonly #input: HTMLInputElement | HTMLSelectElement;
    readonly #args: EditorArgs;
    #first = '';
    constructor(args: EditorArgs) {
      this.#args = args;
      const input = document.createElement(edit.kind === 'choice' ? 'select' : 'input');
      input.className = 'lz-cell-input';
      input.setAttribute('aria-label', args.column.name || args.column.field);
      if (edit.required) input.setAttribute('aria-required', 'true');
      if (input instanceof HTMLSelectElement) {
        for (const { value, text } of [...(edit.required ? [] : [{ value: '', text: wide }]), ...(edit.items ?? [])]) input.append(new Option(text, String(value)));
      } else {
        const isText = edit.kind === 'text';
        Object.assign(input, { type: 'text', autocomplete: 'off', dir: isText ? 'auto' : 'ltr', inputMode: isText ? '' : 'decimal' });
      }
      args.container.append(input);
      this.#input = input;
    }
    focus() {
      this.#input.focus();
    }
    destroy() {
      this.#input.remove();
    }
    loadValue(item: Item) {
      const value = item[this.#args.column.field] ?? '';
      /* Dates come from the server with a time. */
      this.#input.value = value !== '' && edit.kind === 'date' ? formatDate(String(value).slice(0, 10), { language }) : String(value);
      this.#first = this.#input.value;
      this.#input.focus();
      if (this.#input instanceof HTMLInputElement) this.#input.select();
    }
    isValueChanged() {
      return this.#input.value !== this.#first;
    }
    validate() {
      const read = readCell(this.#input.value, edit, this.#args.item, language);
      const isWrong = 'problem' in read;
      this.#input.setAttribute('aria-invalid', String(isWrong));
      return isWrong ? { valid: false, msg: read.problem } : { valid: true };
    }
    serializeValue() {
      const read = readCell(this.#input.value, edit, this.#args.item, language);
      return 'value' in read ? read.value : null;
    }
    applyValue(item: Item, value: unknown) {
      item[this.#args.column.field] = value;
    }
  };
}
