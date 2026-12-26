import type { Operator } from './words';

/* What a condition is, and how one that was saved is read again. Apart from the words, so that a page can read a saved view with little code. */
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
