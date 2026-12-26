/** @jsxImportSource react */
import type { ComponentProps } from 'react';
import { useFieldLink } from '../fields/Field';
import { classes } from '../shared/styles';

export interface SelectItem<Value extends string = string> {
  value: Value;
  text: string;
  disabled?: boolean | undefined;
  /** Items with the same group stand together under its name. */
  group?: string | undefined;
}
export interface SelectProps<Value extends string = string> extends Omit<ComponentProps<'select'>, 'value' | 'defaultValue' | 'onChange' | 'multiple' | 'size' | 'children'> {
  items: readonly SelectItem<Value>[];
  value: Value | null;
  onChange: (value: Value | null) => void;
  /** Shown while nothing is chosen. It can be chosen again unless the field is required. */
  placeholder?: string | undefined;
}

/** One of a short list, with the list of the browser. For a long list use `Combobox`. */
export function Select<Value extends string>({ items, value, onChange, placeholder, className, ...rest }: SelectProps<Value>) {
  const { aria } = useFieldLink(rest);
  const option = (item: SelectItem<Value>) => (
    <option key={item.value} value={item.value} disabled={item.disabled}>
      {item.text}
    </option>
  );
  const groups = [...new Set(items.map(item => item.group))];
  return (
    <select {...rest} {...aria} className={classes('lz-input', className)} value={value ?? ''} onChange={event => onChange(items.find(item => item.value === event.target.value)?.value ?? null)}>
      {placeholder === undefined && value !== null ? null : (
        <option value="" disabled={Boolean(aria['aria-required']) || placeholder === undefined}>
          {placeholder ?? ''}
        </option>
      )}
      {groups.map(group => {
        const members = items.filter(item => item.group === group).map(option);
        return group === undefined ? members : (
          <optgroup key={group} label={group}>
            {members}
          </optgroup>
        );
      })}
    </select>
  );
}
