/** @jsxImportSource react */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type ComponentProps, type ReactNode } from 'react';
import { IconButton } from '../actions/Button';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { useFieldLink, useOwnError } from './Field';
import { LetterCount } from './LetterCount';

type Native = Omit<ComponentProps<'input'>, 'onChange' | 'value' | 'defaultValue' | 'size' | 'type'>;

export interface TextInputProps extends Native {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onChange?: ((value: string, event: ChangeEvent<HTMLInputElement>) => void) | undefined;
  type?: 'text' | 'search' | 'tel' | 'email' | 'url' | 'password' | undefined;
  /** A unit or an icon before the text, or a button. A text is read out with the hint. */
  start?: ReactNode;
  end?: ReactNode;
  /** A button at the end empties the field. It appears when something is written. */
  clearable?: boolean | undefined;
}

/* As if the reader had marked all and pressed Delete: the page hears of it like of any typing, and undo brings the text back. */
const empty = (input: HTMLInputElement) => {
  input.focus();
  input.select();
  document.execCommand('delete');
};

/* Written from left to right in every language. */
const LTR_TYPES = new Set(['email', 'url', 'tel', 'password']);
const isStatic = (part: ReactNode): part is string => typeof part === 'string';

/** One line of text. The direction follows the first letter, so Arabic and Latin values both read well. */
export function TextInput({ type = 'text', start, end, clearable = false, onChange, className, dir, placeholder, ...rest }: TextInputProps) {
  const unitId = useId();
  const texts = useTexts();
  const { aria } = useFieldLink(rest);
  const isLtr = LTR_TYPES.has(type);
  const units = [isStatic(start) && `${unitId}-start`, isStatic(end) && `${unitId}-end`];
  const input = (
    <input
      {...rest}
      {...aria}
      aria-describedby={classes(aria['aria-describedby'], ...units) || undefined}
      type={type}
      dir={dir ?? (isLtr ? 'ltr' : 'auto')}
      /* a space lets the style sheet see that the field is empty */
      placeholder={placeholder ?? ' '}
      className={classes('lz-input', className)}
      onChange={event => onChange?.(event.target.value, event)}
    />
  );
  if (start === undefined && end === undefined && !clearable) return input;
  const part = (content: ReactNode, id: string) =>
    isStatic(content) ? (
      <span className="lz-unit" id={id}>
        <bdi>{content}</bdi>
      </span>
    ) : (
      content
    );
  /* What comes before a value from left to right stays before it: GWC-18. */
  return (
    <span className="lz-box" dir={isStatic(start) && (isLtr || dir === 'ltr') ? 'ltr' : undefined}>
      {part(start, `${unitId}-start`)}
      {input}
      {clearable && !rest.disabled && !rest.readOnly ? <IconButton icon="x" label={texts.clear} className="lz-clear" onClick={event => empty(event.currentTarget.parentElement!.querySelector('input')!)} /> : null}
      {part(end, `${unitId}-end`)}
    </span>
  );
}

export type AddressInputProps = Omit<TextInputProps, 'type' | 'dir'>;

/* The browser knows what a valid address is; the words are ours. The error appears after leaving the field. */
function AddressInput({ type, example, onBlur, onChange, ...rest }: AddressInputProps & { type: 'email' | 'url'; example: string }) {
  const texts = useTexts();
  const [isWrong, setWrong] = useState(false);
  useOwnError(isWrong ? texts[type === 'email' ? 'wrongEmail' : 'wrongUrl'].replace('#', example) : null);
  return (
    <TextInput
      {...rest}
      type={type}
      onBlur={event => {
        setWrong(event.target.validity.typeMismatch);
        onBlur?.(event);
      }}
      onChange={(value, event) => {
        if (isWrong && !event.target.validity.typeMismatch) setWrong(false);
        onChange?.(value, event);
      }}
    />
  );
}
export const EmailInput = (props: AddressInputProps) => <AddressInput autoComplete="email" {...props} type="email" example="name@example.com" />;
export const UrlInput = (props: AddressInputProps) => <AddressInput {...props} type="url" example="https://example.com" />;

export interface PasswordInputProps extends Omit<TextInputProps, 'clearable' | 'type' | 'dir' | 'end' | 'start' | 'autoComplete'> {
  /** Tells password managers whether to fill the saved password or to offer a new one. */
  autoComplete: 'current-password' | 'new-password';
}

export function PasswordInput(props: PasswordInputProps) {
  const texts = useTexts();
  const [shown, setShown] = useState(false);
  return <TextInput spellCheck={false} autoCapitalize="off" {...props} type={shown ? 'text' : 'password'} dir="ltr" end={<IconButton icon="eye" label={texts.showPassword} aria-pressed={shown} disabled={props.disabled} onClick={() => setShown(!shown)} />} />;
}

export interface TextAreaProps extends Omit<ComponentProps<'textarea'>, 'onChange' | 'value' | 'defaultValue' | 'maxLength'> {
  value: string;
  onChange?: ((value: string) => void) | undefined;
  rows?: number | undefined;
  /** Grows with the text up to this many rows, then scrolls. */
  maxRows?: number | undefined;
  /** Counts the letters. Longer text is kept and marked as an error, so nothing that was pasted is lost without a word. */
  maxLength?: number | undefined;
}

const grow = (element: HTMLTextAreaElement, maxRows: number) => {
  element.style.setProperty('block-size', 'auto');
  const { lineHeight, paddingBlockStart, paddingBlockEnd, borderBlockStartWidth, borderBlockEndWidth } = getComputedStyle(element);
  const px = Number.parseFloat;
  const edges = px(borderBlockStartWidth) + px(borderBlockEndWidth);
  const most = px(lineHeight) * maxRows + px(paddingBlockStart) + px(paddingBlockEnd) + edges;
  element.style.setProperty('block-size', `${Math.min(element.scrollHeight + edges, most)}px`);
};

export function TextArea({ value, onChange, rows = 3, maxRows = 10, maxLength, className, ...rest }: TextAreaProps) {
  const area = useRef<HTMLTextAreaElement>(null);
  const counterId = useId();
  const { aria } = useFieldLink(rest);

  /* After every change of the text. */
  useLayoutEffect(() => {
    if (area.current) grow(area.current, maxRows);
  });
  /* Another width breaks the lines in other places. */
  useEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    /* A dialog opens after its content is there. Until then nothing in it has a height. */
    grow(element, maxRows);
    let width = element.clientWidth;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      /* Safari reports an error when the size changes again while it tells about a size. */
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => grow(element, maxRows));
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [maxRows]);

  return (
    <>
      <textarea {...rest} {...aria} aria-describedby={classes(aria['aria-describedby'], maxLength !== undefined && counterId) || undefined} ref={area} dir="auto" rows={rows} value={value} className={classes('lz-input', className)} onChange={event => onChange?.(event.target.value)} />
      {maxLength === undefined ? null : <LetterCount value={value} max={maxLength} id={counterId} />}
    </>
  );
}
