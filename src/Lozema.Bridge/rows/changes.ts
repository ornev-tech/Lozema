import type { Item } from './framework.ts';

export interface RowChange {
  id: unknown;
  /** Only the fields that differ from what is saved. */
  values: Item;
  item: Item;
}
interface Step { id: unknown; field: string; from: unknown; to: unknown }

const isSame = (a: unknown, b: unknown) => (a ?? '') === (b ?? '');

/** The cells that were changed and not saved. They outlive a new order or another page of the list. */
export class Changes {
  readonly #rows = new Map<unknown, { item: Item; saved: Item; values: Item }>();
  #steps: Step[] = [];

  get count(): number {
    let sum = 0;
    for (const { values } of this.#rows.values()) sum += Object.keys(values).length;
    return sum;
  }
  get canUndo(): boolean {
    return this.#steps.length > 0;
  }
  has(id: unknown, field: string): boolean {
    return field in (this.#rows.get(id)?.values ?? {});
  }
  list(): RowChange[] {
    return [...this.#rows].map(([id, { item, values }]) => ({ id, item, values: { ...values } }));
  }
  put(id: unknown, item: Item, field: string, to: unknown): void {
    this.#steps.push({ id, field, from: item[field], to });
    this.#write(id, item, field, to);
  }
  #write(id: unknown, item: Item, field: string, to: unknown): void {
    const row = this.#rows.get(id) ?? { item, saved: {}, values: {} };
    if (!(field in row.saved)) row.saved[field] = item[field];
    row.item[field] = to;
    if (isSame(row.saved[field], to)) {
      delete row.values[field];
      delete row.saved[field];
    } else row.values[field] = to;
    if (Object.keys(row.values).length) this.#rows.set(id, row);
    else this.#rows.delete(id);
  }
  /** Takes back the last step. Returns what it changed. */
  undo(itemOf: (id: unknown) => Item | undefined): Step | null {
    const step = this.#steps.pop();
    if (!step) return null;
    const item = this.#rows.get(step.id)?.item ?? itemOf(step.id);
    if (item) this.#write(step.id, item, step.field, step.from);
    return step;
  }
  /** Puts the changes into rows that came anew from the server. */
  apply(items: readonly Item[], idOf: (item: Item) => unknown): boolean {
    let isTouched = false;
    if (!this.#rows.size) return isTouched;
    for (const item of items) {
      const row = this.#rows.get(idOf(item));
      if (!row || row.item === item) continue;
      for (const field of Object.keys(row.values)) row.saved[field] = item[field];
      row.item = Object.assign(item, row.values);
      isTouched = true;
    }
    return isTouched;
  }
  /** These rows are saved. A value that was changed again in the meantime stays unsaved. */
  saved(sent: readonly RowChange[]): void {
    for (const { id, values } of sent) {
      const row = this.#rows.get(id);
      if (!row) continue;
      for (const [field, value] of Object.entries(values)) {
        if (isSame(row.values[field], value)) {
          delete row.values[field];
          delete row.saved[field];
        } else row.saved[field] = value;
      }
      if (!Object.keys(row.values).length) this.#rows.delete(id);
    }
    /* What is saved is changed back by editing it again, not by undo. */
    this.#steps = [];
  }
  /** Gives every row its saved values back. */
  discard(): void {
    for (const { item, saved } of this.#rows.values()) Object.assign(item, saved);
    this.#rows.clear();
    this.#steps = [];
  }
}
