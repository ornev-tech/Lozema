/** @jsxImportSource react */
import type { IconName } from '@lozema/core';
import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button, IconButton, type ButtonProps } from '../actions/Button';
import { CopyButton } from '../actions/groups';
import { Icon } from '../shared/Icon';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { usePopover } from '../shared/usePopover';
import type { Tone } from './marks';

const TONE_ICONS = { info: 'info', success: 'done', warning: 'alert', danger: 'stop' } as const satisfies Partial<Record<Tone, IconName>>;
export type MessageTone = keyof typeof TONE_ICONS;
export const ToneIcon = ({ tone }: { tone: MessageTone }) => <Icon name={TONE_ICONS[tone]} />;

export interface CalloutProps {
  tone?: MessageTone | undefined;
  title: string;
  children?: ReactNode;
  /** Buttons or links. */
  actions?: ReactNode;
  onClose?: (() => void) | undefined;
  /** Set it when the message appears because of what the person did. It is then read out at once. */
  announce?: boolean | undefined;
}

/** A message that stays on the page. */
export function Callout({ tone = 'info', title, children, actions, onClose, announce = false }: CalloutProps) {
  const texts = useTexts();
  return (
    <div className={classes('lz-callout', tone !== 'info' && `lz-callout-${tone}`)} role={announce ? 'alert' : undefined}>
      <ToneIcon tone={tone} />
      <div>
        <strong>{title}</strong>
        {children ? <div>{children}</div> : null}
        {actions ? <div className="lz-callout-actions">{actions}</div> : null}
      </div>
      {onClose ? <IconButton icon="x" label={texts.close} onClick={onClose} /> : null}
    </div>
  );
}

export interface EmptyStateProps {
  /** Nothing yet, nothing found, or not allowed. Each has its own words and icon. */
  kind: 'noData' | 'noResults' | 'noAccess';
  title?: string | undefined;
  text?: ReactNode;
  /** The next step: add the first one, clear the search, ask for access. */
  action?: ReactNode;
  /** The level of the heading in its page. */
  level?: 1 | 2 | 3 | undefined;
}
const EMPTY_ICONS = { noData: 'box', noResults: 'search', noAccess: 'lock' } as const satisfies Record<EmptyStateProps['kind'], IconName>;

export function EmptyState({ kind, title, text, action, level = 2 }: EmptyStateProps) {
  const texts = useTexts();
  const Heading = `h${level}` as const;
  const words = title ?? texts[`${kind}Title`];
  return (
    <div className="lz-empty">
      <Icon name={EMPTY_ICONS[kind]} />
      <Heading>{words}</Heading>
      <p>{text ?? texts[`${kind}Text`]}</p>
      <div className="lz-empty-actions">{action}</div>
      {kind === 'noResults' ? <output className="lz-sr">{words}</output> : null}
    </div>
  );
}

export interface ErrorPageProps {
  code: 403 | 404 | 500 | 'offline';
  /** The number of the failure in the log of the server. Never show the failure itself. */
  reference?: string | undefined;
  homeHref?: string | undefined;
  onRetry?: (() => void) | undefined;
}

/** The whole content of a page that failed. The server must answer with the same status. */
export function ErrorPage({ code, reference, homeHref = '/', onRetry }: ErrorPageProps) {
  const texts = useTexts();
  const name = ({ 403: 'forbidden', 404: 'notFound', 500: 'broken', offline: 'offline' } as const)[code];
  const title = texts[`${name}Title`];
  return (
    <div className="lz-empty">
      <title>{title}</title>
      <Icon name={code === 403 ? 'lock' : code === 404 ? 'search' : 'alert'} />
      <h1>{title}</h1>
      <p>{texts[`${name}Text`]}</p>
      {reference ? (
        <p className="lz-muted">
          {texts.reference} <bdi className="lz-num lz-ltr">{reference}</bdi> <CopyButton value={reference} label={texts.copyReference} />
        </p>
      ) : null}
      <div className="lz-empty-actions">
        {onRetry ? (
          <Button variant="main" icon="refresh" onClick={onRetry}>
            {texts.tryAgain}
          </Button>
        ) : null}
        {code === 'offline' ? null : (
          <a className="lz-btn" href={homeHref}>
            <Icon name="home" />
            {texts.goHome}
          </a>
        )}
      </div>
    </div>
  );
}

/* The press that closes a panel must not also press what is below it. */
const swallowClick = () => {
  const watching = new AbortController();
  const { signal } = watching;
  const once = { capture: true, signal };
  /* Only this one click: the next press works, however busy the page is. */
  const stop = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    watching.abort();
  };
  document.addEventListener('click', stop, once);
  /* The click comes right after the pointer goes up. After a drag there is none. */
  const end = () => setTimeout(() => watching.abort());
  document.addEventListener('pointerup', end, once);
  document.addEventListener('pointercancel', end, once);
};

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

function PopoverPanel({ id, title, anchor, onClose, children }: { id: string; title: string; anchor: RefObject<HTMLElement | null>; onClose: (giveBack: boolean) => void; children: PopoverButtonProps['children'] }) {
  const texts = useTexts();
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  usePopover({
    panel,
    anchor,
    onClose: () => onClose(false),
    onPressOutside: swallowClick,
    /* Without controls of its own the panel is only read; its close button takes the focus. */
    onShown: element => (body.current?.querySelector<HTMLElement>(FOCUSABLE) ?? element.querySelector<HTMLElement>(FOCUSABLE))?.focus(),
  });
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-interactions -- the page stays usable, and Escape closes only this panel
    <div role="dialog"
      ref={panel}
      id={id}
      popover="manual"
      aria-labelledby={`${id}-title`}
      className="lz-pop lz-pop-pad"
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        onClose(true);
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && !anchor.current?.contains(event.relatedTarget)) onClose(false);
      }}
    >
      <div className="lz-popover-head">
        <strong id={`${id}-title`}>{title}</strong>
        <IconButton icon="x" label={texts.close} onClick={() => onClose(true)} />
      </div>
      <div ref={body}>{typeof children === 'function' ? children(() => onClose(true)) : children}</div>
    </div>
  );
}

export interface PopoverButtonProps extends Omit<ButtonProps, 'href' | 'download' | 'wide' | 'onClick' | 'children' | 'busy'> {
  label: string;
  /** Shows only the icon; the label becomes the name and the tooltip. */
  iconOnly?: boolean | undefined;
  /** The title of the panel, when the button shows something else, such as the chosen value. */
  heading?: string | undefined;
  /** As a function it gets `close`, for a panel that is done after one choice. */
  children: ReactNode | ((close: () => void) => ReactNode);
}

/** A button with a small panel of extra content, such as view options. The page stays usable. */
export function PopoverButton({ label, icon, iconOnly = false, heading, children, ...rest }: PopoverButtonProps) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const shared = { ...rest, ref: anchor, 'aria-haspopup': 'dialog' as const, 'aria-expanded': isOpen, 'aria-controls': isOpen ? id : undefined, onClick: () => setOpen(!isOpen) };
  return (
    <>
      {iconOnly && icon ? (
        <IconButton {...shared} icon={icon} label={label} />
      ) : (
        <Button {...shared} icon={icon}>
          {label}
        </Button>
      )}
      {isOpen ? (
        <PopoverPanel
          id={id}
          title={heading ?? label}
          anchor={anchor}
          onClose={giveBack => {
            setOpen(false);
            if (giveBack) anchor.current?.focus();
          }}
        >
          {children}
        </PopoverPanel>
      ) : null}
    </>
  );
}
