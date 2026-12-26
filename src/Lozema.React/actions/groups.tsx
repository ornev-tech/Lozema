/** @jsxImportSource react */
import { arrowStep, isRtl, type AnyIcon } from '@lozema/core';
import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../shared/Icon';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { Button, IconButton, type ButtonProps } from './Button';
import { MenuButton, type MenuEntry } from './Menu';

export interface ButtonGroupProps {
  label: string;
  /** Buttons share their edges and read as one control. */
  joined?: boolean | undefined;
  children: ReactNode;
}

export function ButtonGroup({ label, joined, children }: ButtonGroupProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form fields, not for buttons
    <div role="group" aria-label={label} className={classes('lz-group', joined && 'lz-group-joined')}>
      {children}
    </div>
  );
}

export interface SplitButtonProps extends Omit<ButtonProps, 'href' | 'download' | 'wide' | 'children'> {
  label: string;
  items: readonly MenuEntry[];
  /** The name of the arrow part. */
  optionsLabel?: string | undefined;
}

/** One main action, and its variations behind an arrow. */
export function SplitButton({ label, items, optionsLabel, variant, size, disabled, ...rest }: SplitButtonProps) {
  const texts = useTexts();
  const look = { variant: variant ?? 'default', size, disabled };
  return (
    <ButtonGroup label={label} joined>
      <Button {...rest} {...look}>
        {label}
      </Button>
      <MenuButton {...look} label={optionsLabel ?? texts.options} items={items} icon="down" iconOnly />
    </ButtonGroup>
  );
}

export interface CopyButtonProps {
  /** Copied exactly as it is, whatever the direction of the page. */
  value: string;
  /** Says what is copied, such as `Copy order number`. */
  label?: string | undefined;
  onCopied?: (() => void) | undefined;
  onFailed?: ((reason: unknown) => void) | undefined;
}

const COPIED_MS = 2000;
const FAILED_MS = 8000;

export function CopyButton({ value, label, onCopied, onFailed }: CopyButtonProps) {
  const texts = useTexts();
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!result) return undefined;
    const timer = setTimeout(() => setResult(null), result === 'copied' ? COPIED_MS : FAILED_MS);
    return () => clearTimeout(timer);
  }, [result]);
  const copy = async () => {
    setResult(null);
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      setResult('failed');
      onFailed?.(error);
      return;
    }
    setResult('copied');
    onCopied?.();
  };
  const message = result === null ? undefined : result === 'copied' ? texts.copied : texts.copyFailed;
  return (
    <>
      <IconButton icon={result === 'copied' ? 'check' : result === 'failed' ? 'alert' : 'copy'} label={label ?? texts.copy} message={message} className={result === null ? undefined : `lz-btn-${result}`} onClick={copy} />
      <output className="lz-sr">{message}</output>
    </>
  );
}

export interface Segment<Value extends string> {
  value: Value;
  /** Always the name of the segment. With `iconOnly` it is read out and not shown. */
  text: string;
  icon?: AnyIcon | undefined;
  iconOnly?: boolean | undefined;
  /** Shown as given, already formatted. */
  count?: string | undefined;
  disabled?: boolean | undefined;
}

export interface SegmentedControlProps<Value extends string> {
  label: string;
  items: readonly Segment<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** The name of the value in a form. */
  name?: string | undefined;
}

/** A choice between a few views. Arrow keys move and choose, and follow the eye in both directions. */
export function SegmentedControl<Value extends string>({ label, items, value, onChange, name }: SegmentedControlProps<Value>) {
  const id = useId();
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    /* Browsers do not agree on the sideways arrows of radio buttons in Arabic, so they are handled here. */
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!step) return;
    event.preventDefault();
    const all = [...event.currentTarget.querySelectorAll<HTMLInputElement>('input:not(:disabled)')];
    const next = all[(all.indexOf(event.target as HTMLInputElement) + step + all.length) % all.length];
    next?.focus();
    next?.click();
  };
  return (
    <div role="radiogroup" tabIndex={-1} aria-label={label} className="lz-seg" onKeyDown={onKeyDown}>
      {items.map(item => (
        <label key={item.value} title={item.iconOnly ? item.text : undefined}>
          <input type="radio" name={name ?? id} value={item.value} checked={item.value === value} disabled={item.disabled} onChange={() => onChange(item.value)} />
          {item.icon ? <Icon name={item.icon} /> : null}
          <span className={item.iconOnly ? 'lz-sr' : undefined}>{item.text}</span>
          {item.count === undefined ? null : <bdi className="lz-seg-count lz-num">{item.count}</bdi>}
        </label>
      ))}
    </div>
  );
}

