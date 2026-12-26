import type { AnyIcon, Language } from '@lozema/core';
import type { Tone } from '../index';

export interface StatusDefinition<Id extends string = string> {
  /** What the server stores. */
  id: Id;
  /** In each language, or one text that is already in the language of the page. */
  name: string | Readonly<Record<Language, string>>;
  tone?: Tone | undefined;
  /** A state is never only a color, so it has an icon beside its name. */
  icon: AnyIcon;
}

export interface Statuses<Id extends string = string> {
  /** In their order. */
  readonly all: readonly StatusDefinition<Id>[];
  /** Nothing for a value that is not in the list, such as one of a newer server. */
  find: (id: string) => StatusDefinition<Id> | undefined;
  /** The name, or the value itself when it is not in the list. */
  nameOf: (id: string, language: Language) => string;
  /** For a `Select`, a filter or a menu. */
  options: (language: Language) => { value: Id; text: string }[];
  /** Sorts by the order of the list, not by letters. Unknown values stand last. */
  compare: (one: string, other: string) => number;
}

/** The states of the records of a module, once for its lists, forms, filters and boards. Their order is the order of the list. */
export function defineStatuses<const Id extends string>(all: readonly StatusDefinition<Id>[]): Statuses<Id> {
  const places = new Map<string, number>(all.map(({ id }, place) => [id, place]));
  if (places.size !== all.length) throw new Error('Two states have the same id.');
  const nameIn = ({ name }: StatusDefinition, language: Language) => (typeof name === 'string' ? name : name[language]);
  const find = (id: string) => all[places.get(id) ?? -1];
  const placeOf = (id: string) => places.get(id) ?? all.length;
  return {
    all,
    find,
    nameOf: (id, language) => { const one = find(id); return one ? nameIn(one, language) : id; },
    options: language => all.map(one => ({ value: one.id, text: nameIn(one, language) })),
    compare: (one, other) => placeOf(one) - placeOf(other),
  };
}
