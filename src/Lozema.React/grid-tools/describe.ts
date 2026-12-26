import { formatDate, formatNumber, type Reader } from '@lozema/core';
import type { GridField, GridFilter, GridOperator } from './query';
import type { Words } from './words';

const dateWords = { above: 'after', from: 'since', below: 'before', to: 'until', is: 'on', between: 'between' } as const;

export const operatorText = (is: GridOperator, kind: GridField['kind'], words: Words): string => words[kind === 'date' && is in dateWords ? dateWords[is as keyof typeof dateWords] : is];

/** A condition as a person says it: "Total: more than 100". */
export const describeFilter = ({ is, values }: GridFilter, field: GridField, words: Words, reader: Reader): string => {
  const shown = values.map(value => (field.kind === 'number' ? formatNumber(Number(value), reader, { maximumFractionDigits: 10 }) : field.kind === 'date' ? formatDate(value, reader) : field.options?.find(one => one.value === value)?.text ?? value));
  const list = is === 'between' ? shown.join(` ${words.and} `) : shown.join(reader.language === 'ar' ? '، ' : ', ');
  return `${field.title}: ${is === 'oneOf' || (is === 'is' && field.kind === 'number') ? '' : `${operatorText(is, field.kind, words)} `}${list}`;
};
