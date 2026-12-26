/** @jsxImportSource react */
import type { Reader } from '@lozema/core';
import { useState, type ReactNode } from 'react';
import { Button, Field, PopoverButton, Select, useReader } from '../index';
import { ConditionValue } from '../advanced-choices/ConditionValue';
import { describeCondition, firstValue, isConditionComplete, needsValue, operatorNames, operatorsOf, type FilterCondition, type FilterField } from '../conditions/conditions';
import type { SetFilter } from './FilterSet';
import { useWords } from './words';

export interface FilterButtonProps {
  /** The name of the filter. It is the title of the panel. */
  label: string;
  /** Its value in words, or `null` for all. */
  active: string | null;
  disabled?: boolean | undefined;
  /** As a function it gets `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
}

/** A filter that needs more room than its place in the bar: the button shows the value, and its panel holds the controls. */
export function FilterButton({ label, active, disabled, children }: FilterButtonProps) {
  const words = useWords();
  const said = active ?? words.any;
  return <PopoverButton className="lz-filter-button" label={said} heading={label} aria-label={`${label}: ${said}`} disabled={disabled}>{children}</PopoverButton>;
}

const wordsOf = (condition: FilterCondition, field: FilterField, words: ReturnType<typeof useWords>, reader: Reader) =>
  field.type === 'yesNo' ? (condition.value === false ? words.no : words.yes) : describeCondition(condition, [{ ...field, text: '' }], reader).trim();

function Editor({ field, value, onDone }: { field: FilterField; value: FilterCondition | null; onDone: (value: FilterCondition | null) => void }) {
  const words = useWords();
  const { language } = useReader();
  const { type } = field;
  const operators = operatorsOf[type];
  const [condition, setCondition] = useState<FilterCondition>(value ?? { field: field.name, operator: operators[0]!, value: firstValue(type, operators[0]!) });
  const [hasProblem, setProblem] = useState(false);
  const isComplete = isConditionComplete(condition);
  const set = (change: Partial<FilterCondition>) => setCondition({ ...condition, ...change });
  const isTurned = condition.operator === 'between' && Array.isArray(condition.value) && condition.value.every(part => part !== null);
  const apply = () => {
    if (isComplete) onDone(condition);
    else setProblem(true);
  };
  return (
    /* Not a form of its own, because it may stand inside one, such as a dialog. That one must not be sent with Enter. */
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Enter comes from the field inside
    <div className="lz-filter-panel" onKeyDown={event => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
      event.preventDefault();
      apply();
    }}>
      {type === 'yesNo' ? (
        <Field label={words.value}><Select value={condition.value === false ? 'no' : 'yes'} items={[{ value: 'yes', text: words.yes }, { value: 'no', text: words.no }]} onChange={next => set({ value: next === 'yes' })} /></Field>
      ) : (
        <>
          <Field label={words.operator}>
            <Select value={condition.operator} items={operators.map(name => ({ value: name, text: operatorNames[language][name] }))} onChange={next => {
              if (!next) return;
              const [now, then] = [firstValue(type, condition.operator), firstValue(type, next)];
              const isSameKind = needsValue(next) && needsValue(condition.operator) && Array.isArray(now) === Array.isArray(then);
              set({ operator: next, value: isSameKind ? condition.value : needsValue(next) ? then : null });
            }} />
          </Field>
          {needsValue(condition.operator) ? <ConditionValue field={{ ...field, type }} condition={condition} names={words} error={hasProblem && !isComplete ? (isTurned ? words.order : words.fill) : null} onChange={next => set({ value: next })} /> : null}
        </>
      )}
      <div>
        <Button variant="main" onClick={apply}>{words.apply}</Button>
        <Button onClick={() => onDone(null)}>{words.clear}</Button>
      </div>
    </div>
  );
}

export interface ConditionFilterProps {
  field: FilterField;
  /** The condition of this field, or `null`. */
  value: FilterCondition | null;
  onChange: (value: FilterCondition | null) => void;
  disabled?: boolean | undefined;
}

/** One field that people include or exclude by: what it contains or not, one of some values or none of them, more, less, between, empty. */
export function ConditionFilter({ field, value, onChange, disabled }: ConditionFilterProps) {
  const words = useWords();
  const reader = useReader();
  return (
    <FilterButton label={field.text} active={value && wordsOf(value, field, words, reader)} disabled={disabled}>
      {close => <Editor field={field} value={value} onDone={next => { onChange(next); close(); }} />}
    </FilterButton>
  );
}

/** A filter for each field, ready for `FilterSet`. `toCriteria({ match: 'all', rules: value }, fields)` makes the request of the conditions, and `readConditions` reads them again. */
export const useConditionFilters = (fields: readonly FilterField[], value: readonly FilterCondition[], onChange: (value: FilterCondition[]) => void): SetFilter[] => {
  const words = useWords();
  const reader = useReader();
  return fields.map(field => {
    const condition = value.find(one => one.field === field.name) ?? null;
    const put = (next: FilterCondition | null) => onChange([...value.filter(one => one.field !== field.name), ...(next ? [next] : [])]);
    return { id: field.name, label: field.text, group: true, active: condition && wordsOf(condition, field, words, reader), onRemove: () => put(null), control: <ConditionFilter field={field} value={condition} onChange={put} /> };
  });
};
