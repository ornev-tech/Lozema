/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { FilterBuilder } from '../advanced-choices/advanced-choices';
import { announce, Button, Field, IconButton, NumberInput, Select, TextArea, TextInput, useReader } from '../index';
import { conditionsFor, isFilled, type Rule, type RuleAction, type RuleEvent, type RuleInput, type RuleStep, type RuleValue } from './rule';
import { useWords } from './words';

export interface RuleBuilderProps {
  /** What can start a rule, each with the fields that its conditions may ask about. */
  events: readonly RuleEvent[];
  /** What a rule can do. */
  actions: readonly RuleAction[];
  value: Rule;
  onChange: (value: Rule) => void;
  /** Marks everything that is missing. Turn it on when the person saves and `isRuleComplete` says no. */
  showProblems?: boolean | undefined;
  disabled?: boolean | undefined;
}

function Input({ input, value, error, onChange }: { input: RuleInput; value: RuleValue; error: string | undefined; onChange: (value: RuleValue) => void }) {
  const words = useWords();
  const text = typeof value === 'string' ? value : '';
  return (
    <Field label={input.label} required={input.required !== false} error={error}>
      {input.type === 'number' ? <NumberInput value={typeof value === 'number' ? value : null} onChange={onChange} />
        : input.type === 'choice' ? <Select placeholder={words.choose} items={input.items ?? []} value={text || null} onChange={onChange} />
        : input.type === 'longText' ? <TextArea value={text} onChange={onChange} />
        : <TextInput value={text} onChange={onChange} />}
    </Field>
  );
}

/** When something happens, if conditions hold, then do one thing after another. It writes the rule; the server runs it. */
export function RuleBuilder({ events, actions, value, onChange, showProblems = false, disabled }: RuleBuilderProps) {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const list = useRef<HTMLOListElement>(null);
  const focusAfter = useRef<{ at: number; where: string } | null>(null);
  /* A new action takes the focus, a moved one keeps it, and after deleting one it goes to its neighbor. */
  useEffect(() => {
    const wanted = focusAfter.current;
    if (!wanted) return;
    focusAfter.current = null;
    const step = list.current?.children[wanted.at];
    const button = step?.querySelector<HTMLElement>(`${wanted.where}:not([aria-disabled=true])`) ?? step?.querySelector<HTMLElement>('select');
    (button ?? document.getElementById(`${id}-add`))?.focus();
  });
  const { event, conditions, steps } = value;
  const fields = events.find(one => one.id === event)?.fields ?? [];
  const put = (next: readonly RuleStep[]) => onChange({ ...value, steps: next });
  const replace = (at: number, step: RuleStep) => put(steps.map((other, index) => (index === at ? step : other)));
  const number = (at: number) => formatNumber(at + 1, reader);
  const move = (at: number, by: -1 | 1) => {
    const next = [...steps];
    const [step] = next.splice(at, 1);
    next.splice(at + by, 0, step!);
    focusAfter.current = { at: at + by, where: by < 0 ? '[data-part=up]' : '[data-part=down]' };
    put(next);
    announce(words.stepMoved.replace('#', number(at + by)).replace('$', number(steps.length - 1)));
  };
  const part = (name: 'when' | 'if' | 'then', content: ReactNode) => (
    <section className={`lz-automation-part lz-automation-${name}`} aria-labelledby={`${id}-${name}`}>
      <strong id={`${id}-${name}`}>{name === 'then' ? words.thenDo : words[name]}</strong>
      <div>{content}</div>
    </section>
  );
  return (
    <fieldset className="lz-automation" disabled={disabled}>
      {part('when', (
        <Field label={<span className="lz-sr">{words.chooseEvent}</span>} error={showProblems && event === null ? words.eventMissing : undefined}>
          <Select placeholder={words.chooseEvent} items={events.map(one => ({ value: one.id, text: one.text }))} value={event} onChange={next => onChange({ ...value, event: next, conditions: conditionsFor(conditions, events.find(one => one.id === next)?.fields ?? []) })} />
        </Field>
      ))}
      {part('if', event === null ? <p className="lz-muted">{words.chooseFirst}</p> : !fields.length ? <p className="lz-muted">{words.noFields}</p> : (
        <FilterBuilder fields={fields} value={conditions} showProblems={showProblems} texts={{ filter: words.conditions, match: words.match, none: words.always }} onChange={next => onChange({ ...value, conditions: next })} />
      ))}
      {part('then', (
        <>
          {steps.length ? (
            <ol ref={list} className="lz-automation-steps">
              {steps.map((step, at) => {
                const action = actions.find(one => one.id === step.action);
                return (
                  // oxlint-disable-next-line react/no-array-index-key -- the place is the only name that a step has
                  <li key={at}>
                    <div className="lz-automation-step">
                      <Field label={words.step.replace('#', number(at))} error={showProblems && !action ? words.stepMissing : undefined}>
                        <Select placeholder={words.chooseStep} items={actions.map(one => ({ value: one.id, text: one.text }))} value={step.action} onChange={next => replace(at, { action: next, values: {} })} />
                      </Field>
                      <IconButton icon="up" data-part="up" label={words.stepUp.replace('#', number(at))} aria-disabled={at === 0 || undefined} onClick={() => move(at, -1)} />
                      <IconButton icon="down" data-part="down" label={words.stepDown.replace('#', number(at))} aria-disabled={at === steps.length - 1 || undefined} onClick={() => move(at, 1)} />
                      <IconButton icon="trash" label={words.removeStep.replace('#', number(at))} onClick={() => {
                        focusAfter.current = { at: Math.min(at, steps.length - 2), where: 'select' };
                        put(steps.filter((_, index) => index !== at));
                      }} />
                    </div>
                    {action?.inputs?.map(input => <Input key={`${action.id} ${input.name}`} input={input} value={step.values[input.name] ?? null} error={showProblems && !isFilled(input, step.values[input.name]) ? words.valueMissing : undefined} onChange={next => replace(at, { ...step, values: { ...step.values, [input.name]: next } })} />)}
                  </li>
                );
              })}
            </ol>
          ) : <p className={showProblems ? 'lz-field-error' : 'lz-muted'}>{showProblems ? words.stepsMissing : words.noSteps}</p>}
          <Button id={`${id}-add`} size="sm" icon="plus" onClick={() => {
            focusAfter.current = { at: steps.length, where: 'select' };
            put([...steps, { action: actions.length === 1 ? actions[0]!.id : null, values: {} }]);
          }}>{words.addStep}</Button>
        </>
      ))}
    </fieldset>
  );
}
