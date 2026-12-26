/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button, DatePicker, Field, IconButton, MultiSelect, NumberInput, Select, TextInput, useReader } from '../index';
import { firstValue, isConditionComplete, isGroup, needsValue, operatorNames, operatorsOf, type FilterCondition, type FilterField, type FilterGroup, type FilterValue, type Operator } from '../conditions/conditions';
import { useWords } from './words';

export interface FilterBuilderProps {
  fields: readonly FilterField[];
  value: FilterGroup;
  onChange: (value: FilterGroup) => void;
  /** Marks conditions without a value. Turn it on when the person asks for the result and `isFilterComplete` says no. */
  showProblems?: boolean | undefined;
  /** Other words where the conditions choose no records: the name of all conditions, what stands before "all" and "any", and what is said without conditions. */
  texts?: { filter?: string; match?: string; none?: string } | undefined;
}

interface RowProps {
  fields: readonly FilterField[];
  condition: FilterCondition;
  number: string;
  hasProblem: boolean;
  onChange: (condition: FilterCondition) => void;
  onRemove: () => void;
}

function ConditionRow({ fields, condition, number, hasProblem, onChange, onRemove }: RowProps) {
  const words = useWords();
  const { language } = useReader();
  const field = fields.find(({ name }) => name === condition.field) ?? fields[0]!;
  const { operator, value } = condition;
  const named = words.condition.replace('#', number);
  const set = (next: FilterValue) => onChange({ ...condition, value: next });
  /* Each value is a field of its own, so that its name, its own message and the missing value are read out with it. */
  const part = (name: string, control: ReactNode, isLast = true) => (
    <Field key={name} className="lz-rule-value" label={<span className="lz-sr">{`${named}, ${name}`}</span>} error={hasProblem && isLast ? words.fill : null}>{control}</Field>
  );
  const one = (name: string, current: unknown, put: (next: string | number | null) => void, isLast = true) =>
    part(name, field.type === 'number' ? <NumberInput decimals={6} value={typeof current === 'number' ? current : null} onChange={put} />
      : field.type === 'date' ? <DatePicker value={typeof current === 'string' && current ? current : null} onChange={put} />
        : <TextInput dir="auto" value={typeof current === 'string' ? current : ''} onChange={put} />, isLast);
  const input = () => {
    if (!needsValue(operator)) return null;
    if (operator === 'between') {
      const [from = null, to = null] = Array.isArray(value) ? (value as (string | number | null)[]) : [];
      return <>{one(words.value, from, next => set([next, to]), false)}<span>{words.upTo}</span>{one(words.upTo, to, next => set([from, next]))}</>;
    }
    if (field.type === 'yesNo') return <Select aria-label={`${named}, ${words.value}`} value={value === false ? 'no' : 'yes'} items={[{ value: 'yes', text: words.yes }, { value: 'no', text: words.no }]} onChange={next => set(next === 'yes')} />;
    if (field.type === 'choice') {
      const items = field.items ?? [];
      const chosen = Array.isArray(value) ? (value as (string | number)[]) : [];
      return part(words.value, <MultiSelect items={items.map(item => ({ value: String(item.value), text: item.text }))} value={chosen.map(String)} onChange={next => set(items.filter(item => next.includes(String(item.value))).map(item => item.value))} />);
    }
    return one(words.value, value, set);
  };
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the name of each field says the number, so no legend is shown
    <div className="lz-rule" role="group" aria-label={named}>
      <Select aria-label={`${named}, ${words.field}`} value={field.name} items={fields.map(({ name, text }) => ({ value: name, text }))}
        onChange={name => {
          const next = fields.find(other => other.name === name);
          if (!next) return;
          const first = next.type === field.type && next.type !== 'choice' ? operator : operatorsOf[next.type][0]!;
          onChange({ field: next.name, operator: first, value: first === operator && next.type === field.type ? value : firstValue(next.type, first) });
        }}
      />
      <Select aria-label={`${named}, ${words.operator}`} value={operator} items={operatorsOf[field.type].map(name => ({ value: name, text: operatorNames[language][name] }))}
        onChange={next => {
          if (!next) return;
          const [now, then] = [firstValue(field.type, operator), firstValue(field.type, next)];
          const isSameKind = needsValue(next) && needsValue(operator) && Array.isArray(now) === Array.isArray(then);
          onChange({ ...condition, operator: next as Operator, value: isSameKind ? value : needsValue(next) ? then : null });
        }}
      />
      {input()}
      <IconButton icon="trash" label={words.removeCondition.replace('#', number)} onClick={onRemove} />
    </div>
  );
}

interface GroupProps extends FilterBuilderProps {
  /** The number of the group in the filter, such as "2.". Empty for the filter itself. */
  prefix: string;
  onRemove?: (() => void) | undefined;
}

function Group({ fields, value, onChange, showProblems = false, texts, prefix, onRemove }: GroupProps) {
  const words = { ...useWords(), ...texts };
  const reader = useReader();
  const box = useRef<HTMLFieldSetElement>(null);
  const focusAfter = useRef<number | null>(null);
  /* A new condition takes the focus. After deleting one it goes to its neighbor, or to the button that adds. */
  useEffect(() => {
    const at = focusAfter.current;
    if (at === null) return;
    focusAfter.current = null;
    const row = box.current?.querySelectorAll(':scope > .lz-rules-list > li')[at];
    (row?.querySelector<HTMLElement>('select') ?? box.current?.querySelector<HTMLElement>(':scope > .lz-rules-add button'))?.focus();
  });
  const { rules, match } = value;
  const put = (next: FilterGroup['rules']) => onChange({ ...value, rules: next });
  const replace = (at: number, rule: FilterCondition | FilterGroup) => put(rules.map((other, i) => (i === at ? rule : other)));
  const remove = (at: number) => {
    focusAfter.current = Math.min(at, Math.max(0, rules.length - 2));
    put(rules.filter((_, i) => i !== at));
  };
  const fresh = (): FilterCondition => {
    const { name, type } = fields[0]!;
    const operator = operatorsOf[type][0]!;
    return { field: name, operator, value: firstValue(type, operator) };
  };
  const add = (rule: FilterCondition | FilterGroup) => {
    focusAfter.current = rules.length;
    put([...rules, rule]);
  };
  const numberOf = (at: number) => `${prefix}${formatNumber(at + 1, reader)}`;
  return (
    <fieldset ref={box} className="lz-rules-group">
      <legend className="lz-sr">{prefix ? `${words.group} ${prefix.slice(0, -1)}` : words.filter}</legend>
      <div className="lz-rule">
        <span>{words.match}</span>
        <Select aria-label={words.match} value={match} items={[{ value: 'all', text: words.every }, { value: 'any', text: words.any }]} onChange={next => next && onChange({ ...value, match: next })} />
        {onRemove ? <IconButton icon="trash" label={words.removeGroup} onClick={onRemove} /> : null}
      </div>
      {rules.length ? (
        <ol className="lz-rules-list">
          {rules.map((rule, at) => (
            /* The place is the only name that a condition has. */
            // oxlint-disable-next-line react/no-array-index-key -- see above
            <li key={at}>
              {isGroup(rule) ? (
                <Group fields={fields} value={rule} prefix={`${numberOf(at)}.`} showProblems={showProblems} texts={texts} onChange={next => replace(at, next)} onRemove={() => remove(at)} />
              ) : (
                <ConditionRow fields={fields} condition={rule} number={numberOf(at)} hasProblem={showProblems && !isConditionComplete(rule)} onChange={next => replace(at, next)} onRemove={() => remove(at)} />
              )}
            </li>
          ))}
        </ol>
      ) : <p className={prefix && showProblems ? 'lz-field-error' : 'lz-muted'}>{prefix ? words.emptyGroup : words.none}</p>}
      <div className="lz-rules-add">
        <Button size="sm" icon="plus" onClick={() => add(fresh())}>{words.addCondition}</Button>
        {/* One level of groups is enough for "this, and one of those", and can still be read. */}
        {prefix ? null : <Button size="sm" variant="quiet" icon="plus" onClick={() => add({ match: match === 'all' ? 'any' : 'all', rules: [fresh()] })}>{words.addGroup}</Button>}
      </div>
    </fieldset>
  );
}

/** Conditions that a person puts together, in groups where all or any must hold. `toCriteria` turns them into a request. */
export function FilterBuilder(props: FilterBuilderProps) {
  const words = useWords();
  /* Nothing can be asked about yet, such as while the fields are on their way. */
  return props.fields.length ? <Group {...props} prefix="" /> : <p className="lz-muted">{words.none}</p>;
}
