import { formatDate, formatNumber, type Reader } from '@lozema/core';
import { operatorNames, sentences, type Operator } from './words';

/* What a person asks of a list, without a component: FilterBuilder, FilterSet and RecordPicker share it. */
export { operatorNames, type Operator } from './words';

export interface FilterField {
  /** The name on the server, such as `CustomerName`. */
  name: string;
  text: string;
  type: 'text' | 'number' | 'date' | 'choice' | 'yesNo';
  /** For `choice`. The value goes to the server as it is here. */
  items?: readonly { value: string | number; text: string }[] | undefined;
}
export type FilterValue = string | number | boolean | null | readonly (string | number | null)[];
export interface FilterCondition {
  field: string;
  operator: Operator;
  /** A text, a number, a day as `2026-12-22`, yes or no; two of them for `between`, any number for `oneOf`. */
  value: FilterValue;
}
export interface FilterGroup {
  /** Whether all conditions must hold, or one is enough. */
  match: 'all' | 'any';
  rules: readonly (FilterCondition | FilterGroup)[];
}
export type Criteria = readonly unknown[];

export const operatorsOf: Record<FilterField['type'], readonly Operator[]> = {
  text: ['contains', 'without', 'is', 'isNot', 'starts', 'ends', 'empty', 'filled'],
  number: ['is', 'isNot', 'more', 'atLeast', 'less', 'atMost', 'between', 'empty', 'filled'],
  date: ['on', 'before', 'after', 'between', 'empty', 'filled'],
  choice: ['oneOf', 'noneOf', 'empty', 'filled'],
  yesNo: ['is'],
};
export const isGroup = (rule: FilterCondition | FilterGroup): rule is FilterGroup => 'rules' in rule;
export const needsValue = (operator: Operator) => operator !== 'empty' && operator !== 'filled';
/** The value a condition starts with. */
export const firstValue = (type: FilterField['type'], operator: Operator): FilterValue => (operator === 'between' ? [null, null] : operator === 'oneOf' || operator === 'noneOf' ? [] : type === 'yesNo' ? true : type === 'text' ? '' : null);

export const isConditionComplete = ({ operator, value }: FilterCondition): boolean => {
  if (!needsValue(operator)) return true;
  if (Array.isArray(value)) return value.length > 0 && value.every(part => part !== null && part !== '') && (operator !== 'between' || value[0]! <= value[1]!);
  return typeof value === 'string' ? value.trim() !== '' : value !== null;
};
/** Conditions that were saved or came in an address, as they were written with `JSON.stringify`. What is broken, unfinished, or asks for a field or a comparison that is no longer offered is left out. */
export const readConditions = (saved: unknown, fields: readonly FilterField[]): FilterCondition[] => {
  let all: unknown = saved;
  if (typeof saved === 'string') {
    try {
      all = JSON.parse(saved);
    } catch {
      return [];
    }
  }
  return (Array.isArray(all) ? all : []).flatMap((one: Partial<FilterCondition> | null) => {
    const field = fields.find(({ name }) => name === one?.field);
    if (!field || !one?.operator || !operatorsOf[field.type].includes(one.operator)) return [];
    const { operator } = one;
    const value = needsValue(operator) ? one.value ?? null : null;
    const first = firstValue(field.type, operator);
    const parts = Array.isArray(value) ? value : [value];
    const isRight = (part: unknown) => (field.type === 'choice' ? field.items?.some(item => item.value === part) : typeof part === (field.type === 'number' ? 'number' : field.type === 'yesNo' ? 'boolean' : 'string') && (field.type !== 'date' || /^\d{4}-\d\d-\d\d$/.test(String(part)) && !Number.isNaN(Date.parse(String(part)))));
    const isWhole = !needsValue(operator) || (Array.isArray(value) === Array.isArray(first) && (operator !== 'between' || parts.length === 2) && parts.every(isRight));
    const condition = { field: field.name, operator, value };
    return isWhole && isConditionComplete(condition) ? [condition] : [];
  });
};
/** Whether the filter can be sent. An empty filter can; an empty group inside it cannot. */
export const isFilterComplete = ({ rules }: FilterGroup): boolean => rules.every(rule => (isGroup(rule) ? rule.rules.length > 0 && isFilterComplete(rule) : isConditionComplete(rule)));

const nextDay = (day: string) => new Date(Date.parse(`${day}T00:00Z`) + 86_400_000).toISOString().slice(0, 10);
/* The signs that mean something in a search pattern are searched as themselves. */
const pattern = (text: string) => text.replace(/[!%_[]/g, '!$&');
const like = (field: Criteria, operator: 'like' | 'not like', before: '' | '%', text: string, after: '' | '%' = '%'): Criteria => {
  const safe = pattern(text);
  return [field, operator, `${before}${safe}${after}`, ...(safe === text ? [] : ['!'])];
};

const conditionOf = ({ field: name, operator, value }: FilterCondition, type: FilterField['type']): Criteria => {
  const field = [name];
  const missing: Criteria = ['is null', field];
  const text = typeof value === 'string' ? value.trim() : '';
  const [from, to] = Array.isArray(value) ? (value as (string | number)[]) : [];
  /* A record without a value does not have the unwanted one either. The database would leave it out. */
  const orMissing = (criteria: Criteria): Criteria => [criteria, 'or', missing];
  switch (operator) {
    case 'contains': return like(field, 'like', '%', text);
    case 'without': return orMissing(like(field, 'not like', '%', text));
    case 'starts': return like(field, 'like', '', text);
    case 'ends': return like(field, 'like', '%', text, '');
    case 'is': return [field, '=', type === 'text' ? text : value];
    case 'isNot': return orMissing([field, '!=', type === 'text' ? text : value]);
    case 'more': return [field, '>', value];
    case 'atLeast': return [field, '>=', value];
    case 'less': return [field, '<', value];
    case 'atMost': return [field, '<=', value];
    /* A column may hold a time as well, so a day is everything from its start to the start of the next one. */
    case 'on': return [[field, '>=', text], 'and', [field, '<', nextDay(text)]];
    case 'before': return [field, '<', text];
    case 'after': return [field, '>=', nextDay(text)];
    case 'between': return [[field, '>=', from], 'and', type === 'date' ? [field, '<', nextDay(String(to))] : [field, '<=', to]];
    case 'oneOf': return [field, 'in', [value]];
    case 'noneOf': return orMissing([field, 'not in', [value]]);
    case 'empty': return type === 'text' ? [missing, 'or', [field, '=', '']] : missing;
    case 'filled': return type === 'text' ? [['is not null', field], 'and', [field, '!=', '']] : ['is not null', field];
  }
};

/**
 * The filter as criteria of the admin framework, for `request.Criteria`; `null` when there are no conditions.
 * The server checks the names of the fields and the rights, as for every request. It fails for an incomplete filter, because leaving a condition out would show other records than the person asked for.
 */
export const toCriteria = (filter: FilterGroup, fields: readonly FilterField[]): Criteria | null => {
  if (!isFilterComplete(filter)) throw new Error('The filter has a condition without a value.');
  const join = ({ match, rules }: FilterGroup): Criteria | null =>
    rules.map(rule => {
      if (isGroup(rule)) return join(rule);
      const field = fields.find(({ name }) => name === rule.field);
      if (!field) throw new Error(`The filter names the field "${rule.field}", which is not in the list.`);
      return conditionOf(rule, field.type);
    }).reduce((all, next) => (all && next ? [all, match === 'all' ? 'and' : 'or', next] : (all ?? next)), null);
  return join(filter);
};

/* A value keeps its own direction inside the sentence. */
const apart = (text: string) => `\u2068${text}\u2069`;

/** A condition in words, such as `Customer contains “Noor”`, for the active filters above a list. It has hidden direction marks: it is for showing, not for storing. */
export const describeCondition = ({ field: name, operator, value }: FilterCondition, fields: readonly FilterField[], reader: Reader): string => {
  const words = sentences[reader.language];
  const field = fields.find(other => other.name === name);
  if (!field) throw new Error(`The condition names the field "${name}", which is not in the list.`);
  const fill = (sentence: string, ...parts: string[]) => {
    const left = parts.values();
    return sentence.replace(/#/g, () => left.next().value ?? '');
  };
  const show = (one: unknown) => apart(
    field.type === 'number' ? formatNumber(Number(one), reader, { maximumFractionDigits: 6 })
      : field.type === 'date' ? formatDate(String(one), reader)
        : field.type === 'choice' ? field.items?.find(item => item.value === one)?.text ?? String(one)
          : fill(words.text, String(one).trim()));
  if (field.type === 'yesNo' && operator === 'is') return fill(value === false ? words.no : words.yes, field.text);
  const compared = operatorNames[reader.language][operator];
  if (!needsValue(operator)) return fill(words.without, field.text, compared);
  if (operator === 'between' && Array.isArray(value)) return fill(words.without, field.text, fill(words.between, show(value[0]), show(value[1])));
  return fill(words.whole, field.text, compared, Array.isArray(value) ? value.map(show).join(words.comma) : show(value));
};
