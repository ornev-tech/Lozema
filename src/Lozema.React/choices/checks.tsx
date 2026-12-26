/** @jsxImportSource react */
import { arrowStep, isRtl, type AnyIcon } from '@lozema/core';
import { useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { useFieldLink } from '../fields/Field';
import { Icon } from '../shared/Icon';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';

interface CheckLook {
  label?: ReactNode;
  hint?: ReactNode;
  icon?: AnyIcon | undefined;
  isCard?: boolean;
}
type NativeInput = Omit<ComponentProps<'input'>, 'onChange' | 'size'>;

/* The whole row can be pressed. The hint describes the input and is not part of its name. */
function CheckRow({ label, hint, icon, isCard = false, className, onCheck, ...input }: CheckLook & NativeInput & { onCheck: (checked: boolean) => void }) {
  const id = useId();
  const { field } = useFieldLink();
  /* Without words of its own it is the control of the field around it. */
  const hasLabel = label !== undefined;
  return (
    <label className={classes('lz-check', isCard && 'lz-card-choice')}>
      <input {...input} id={input.id ?? (hasLabel ? undefined : field?.id)} aria-invalid={input['aria-invalid'] ?? (field?.invalid || undefined)} aria-labelledby={hasLabel ? `${id}-name` : field?.labelId} aria-describedby={classes(input['aria-describedby'], !hasLabel && field?.describedBy, hint !== undefined && `${id}-hint`) || undefined} className={className ?? 'lz-check-box'} onChange={event => onCheck(event.target.checked)} />
      {hasLabel ? (
        <span className="lz-check-text">
          <span id={`${id}-name`} className={isCard ? 'lz-strong' : undefined}>
            {label}
          </span>
          {hint === undefined ? null : (
            <span className="lz-field-hint" id={`${id}-hint`}>
              {hint}
            </span>
          )}
        </span>
      ) : null}
      {icon ? <Icon name={icon} /> : null}
    </label>
  );
}

export interface CheckboxProps extends Omit<NativeInput, 'type' | 'checked' | 'defaultChecked'> {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  /** Some of what this box stands for is on. */
  mixed?: boolean | undefined;
  onChange: (checked: boolean) => void;
}

export function Checkbox({ mixed = false, onChange, ...rest }: CheckboxProps) {
  const box = useRef<HTMLInputElement>(null);
  /* A press also clears the mark in the browser, so it is set after every change. */
  useEffect(() => {
    if (box.current) box.current.indeterminate = mixed;
  });
  return <CheckRow {...rest} ref={box} type="checkbox" onCheck={onChange} />;
}

export interface ChoiceItem<Value extends string = string> {
  value: Value;
  text: ReactNode;
  hint?: ReactNode;
  icon?: AnyIcon | undefined;
  disabled?: boolean | undefined;
}
interface GroupProps<Value extends string> {
  items: readonly ChoiceItem<Value>[];
  disabled?: boolean | undefined;
  /** Side by side, for a few short texts. */
  row?: boolean | undefined;
  /** Each choice as a card with an icon. */
  cards?: boolean | undefined;
}
export interface CheckboxGroupProps<Value extends string = string> extends GroupProps<Value> {
  value: readonly Value[];
  onChange: (value: Value[]) => void;
  /** A box above the others that turns all of them on or off. */
  selectAll?: boolean | undefined;
}
const listClass = (row = false, cards = false) => (cards ? 'lz-cards' : classes('lz-checks', row && 'lz-checks-row'));

/** Several choices. Put it in a `Field` with `group`, which gives it its name. */
export function CheckboxGroup<Value extends string>({ items, value, onChange, selectAll = false, disabled, row, cards = false }: CheckboxGroupProps<Value>) {
  const texts = useTexts();
  /* In the order of the items. A value that is turned off keeps its state. */
  const pick = (test: (item: ChoiceItem<Value>) => boolean) => onChange(items.filter(item => (item.disabled ? value.includes(item.value) : test(item))).map(item => item.value));
  const open = items.filter(item => !item.disabled);
  const on = open.filter(item => value.includes(item.value)).length;
  const list = (
    <div className={classes(listClass(row, cards), selectAll && !cards && 'lz-checks-inner')}>
      {items.map(item => (
        <CheckRow key={item.value} type="checkbox" label={item.text} hint={item.hint} icon={item.icon} isCard={cards} checked={value.includes(item.value)} disabled={disabled || item.disabled} onCheck={checked => pick(other => (other === item ? checked : value.includes(other.value)))} />
      ))}
    </div>
  );
  if (!selectAll) return list;
  return (
    <>
      <Checkbox label={texts.selectAll} checked={on > 0 && on === open.length} mixed={on > 0 && on < open.length} disabled={disabled} onChange={() => pick(() => on < open.length)} />
      {list}
    </>
  );
}

export interface RadioGroupProps<Value extends string = string> extends GroupProps<Value> {
  value: Value | null;
  onChange: (value: Value) => void;
}

/** One of a few choices. Put it in a `Field` with `group`, which gives it its name. */
export function RadioGroup<Value extends string>({ items, value, onChange, disabled, row, cards = false }: RadioGroupProps<Value>) {
  const name = useId();
  const { field } = useFieldLink();
  /* Browsers do not agree on what Left and Right mean from right to left. Here they follow the screen. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!step) return;
    event.preventDefault();
    const all = [...event.currentTarget.querySelectorAll<HTMLInputElement>('input:enabled')];
    const next = all[(all.indexOf(event.target as HTMLInputElement) + step + all.length) % all.length];
    next?.focus();
    next?.click();
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys belong to the native inputs inside
    <div className={listClass(row, cards)} onKeyDown={onKeyDown}>
      {items.map(item => (
        <CheckRow key={item.value} type="radio" name={name} required={field?.required} label={item.text} hint={item.hint} icon={item.icon} isCard={cards} checked={item.value === value} disabled={disabled || item.disabled} onCheck={() => onChange(item.value)} />
      ))}
    </div>
  );
}

export interface SwitchProps {
  /** The thing that is on or off, such as "Notices". Never "On". Left out only in a `SettingRow`, which names it. */
  label?: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  disabled?: boolean | undefined;
  /** Saves at once. With a promise the switch waits for it, and goes back when saving fails. */
  onChange: (checked: boolean) => void | Promise<unknown>;
}

export function Switch({ label, hint, checked, disabled, onChange }: SwitchProps) {
  const texts = useTexts();
  const [waiting, setWaiting] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const change = async (next: boolean) => {
    if (waiting !== null) return;
    setError(null);
    const saving = onChange(next);
    if (!(saving instanceof Promise)) return;
    setWaiting(next);
    try {
      await saving;
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : texts.notSaved);
    } finally {
      setWaiting(null);
    }
  };
  return (
    <span className="lz-field">
      {/* oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- a native check box tells its state itself */}
      <CheckRow type="checkbox" role="switch" className="lz-switch" label={label} hint={hint} checked={waiting ?? checked} disabled={disabled} aria-busy={waiting !== null || undefined} onCheck={next => void change(next)} />
      <output className={error ? 'lz-field-error' : 'lz-sr'}>
        {error ? <Icon name="stop" /> : null}
        {error}
      </output>
    </span>
  );
}
