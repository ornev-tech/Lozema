/** @jsxImportSource react */
import type { AnyIcon } from '@lozema/core';
import { useRef, useState, type ComponentProps, type MouseEvent } from 'react';
import { useCount } from '../feedback/marks';
import { Icon } from '../shared/Icon';
import { classes } from '../shared/styles';
import { useTip, withOwn, type TooltipOptions } from './Tooltip';

export type ButtonVariant = 'main' | 'default' | 'quiet' | 'danger';
type ClickHandler = (event: MouseEvent<HTMLButtonElement>) => unknown;

interface CommonProps extends Omit<ComponentProps<'button'>, 'onClick'> {
  /** Off, but the keyboard still reaches it, so that a `Tooltip` can say why. `disabled` takes it out of the way of the keyboard. */
  'aria-disabled'?: boolean | undefined;
  variant?: ButtonVariant | undefined;
  size?: 'md' | 'sm' | undefined;
  /** Work is running: the button stays in place and ignores further clicks. */
  busy?: boolean | undefined;
  /** When it returns a promise, the button is busy until the promise settles, so a double click sends one request. */
  onClick?: ClickHandler | undefined;
}

const isPromise = (value: unknown): value is Promise<unknown> => typeof (value as Partial<Promise<unknown>> | null | undefined)?.finally === 'function';

/* The ref answers at once, before React has drawn the busy state. `aria-disabled` also stands for a button that is off and can still be reached. */
const useBusy = (busy: boolean, onClick: ClickHandler | undefined) => {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    if (running.current || event.currentTarget.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const work = onClick?.(event);
    if (!isPromise(work)) return;
    running.current = true;
    setPending(true);
    /* A failure is not swallowed: it reaches the page as an unhandled rejection unless the page catches it. */
    void work.finally(() => {
      running.current = false;
      setPending(false);
    });
  };
  return { isBusy: busy || pending, click };
};

export interface ButtonProps extends CommonProps {
  icon?: AnyIcon | undefined;
  /** An icon behind the words, for where the button leads, such as an arrow after "Next". */
  iconEnd?: AnyIcon | undefined;
  /** Takes the whole width, such as on a phone or in the form for signing in. */
  wide?: boolean | undefined;
  /** Makes it a link that looks like a button: for going to a page, not for doing something. */
  href?: string | undefined;
  /** With `href`: saves the file under this name instead of opening it. */
  download?: string | undefined;
}

export function Button({ variant = 'default', size = 'md', icon, iconEnd, wide = false, href, busy = false, type = 'button', className, onClick, children, ...rest }: ButtonProps) {
  const { isBusy, click } = useBusy(busy, onClick);
  /* A link cannot be off. Then it stays a button, which says so. */
  const isOff = isBusy || rest['aria-disabled'];
  const isButton = href === undefined || rest.disabled || isOff;
  const Tag = (isButton ? 'button' : 'a') as 'button';
  return (
    <Tag {...rest} {...(isButton ? { type } : { href })} className={classes('lz-btn', variant !== 'default' && `lz-btn-${variant}`, size === 'sm' && 'lz-btn-sm', wide && 'lz-btn-wide', className)} aria-busy={isBusy || undefined} aria-disabled={isOff} onClick={isButton ? click : onClick}>
      {isBusy ? <span className="lz-spin" /> : null}
      {icon ? <Icon name={icon} /> : null}
      {children}
      {iconEnd ? <Icon name={iconEnd} /> : null}
    </Tag>
  );
}

export interface IconButtonProps extends Omit<CommonProps, 'children' | 'aria-label'>, Pick<TooltipOptions, 'side'> {
  icon: AnyIcon;
  /** The name of the button. It is also shown as a tooltip. */
  label: string;
  /** Shown beside the button without being asked for, such as the result of the last click. */
  message?: string | undefined;
  /** New things behind the button, such as notices. The number sits inside the button and is part of its name. */
  count?: number | undefined;
}

export function IconButton({ icon, label, side, message, count, variant = 'quiet', className, ...rest }: IconButtonProps) {
  const counted = useCount(count);
  const { control, tip } = useTip(label, { side, message });
  return (
    <>
      <Button
        {...rest}
        variant={variant}
        icon={icon}
        className={classes('lz-btn-icon', counted && 'lz-btn-counted', className)}
        aria-label={counted ? undefined : label}
        {...withOwn(control, rest)}
      >
        {counted ? (
          <span className="lz-sr">
            {label} ({counted.text})
          </span>
        ) : null}
        {counted?.mark}
      </Button>
      {tip}
    </>
  );
}

export interface ToggleButtonProps extends Omit<CommonProps, 'onClick' | 'onChange' | 'busy' | 'children' | 'aria-label' | 'aria-pressed'> {
  /** Says what is turned on. It stays the same in both states. */
  label: string;
  icon?: AnyIcon | undefined;
  /** Shows only the icon; the label becomes the name and the tooltip. */
  iconOnly?: boolean | undefined;
  pressed: boolean;
  onChange: (pressed: boolean) => void;
}

export function ToggleButton({ label, icon, iconOnly, pressed, onChange, ...rest }: ToggleButtonProps) {
  const shared = { ...rest, 'aria-pressed': pressed, onClick: () => onChange(!pressed) };
  return iconOnly && icon ? (
    <IconButton {...shared} icon={icon} label={label} />
  ) : (
    <Button {...shared} icon={icon}>
      {label}
    </Button>
  );
}
