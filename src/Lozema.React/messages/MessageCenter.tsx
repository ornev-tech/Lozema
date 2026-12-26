/** @jsxImportSource react */
import { formatCount, formatNumber, type IconName, type Reader } from '@lozema/core';
import { useEffect, useRef, useState } from 'react';
import { Icon, IconButton, PopoverButton, SegmentedControl, useReader, type MessageTone } from '../index';
import { revealField } from '../shared/reveal';
import { inOrder, keyOf, toneOf, TONES, type PageMessage } from './list';
import { more, toneCounts, toneName, toneNames, words } from './words';

const ICONS = { danger: 'stop', warning: 'alert', info: 'info', success: 'done' } as const satisfies Record<MessageTone, IconName>;

export interface MessageCenterProps {
  /** Those of the form, of the server and of the page together, in any order. A message that is solved is simply no longer in the list. */
  messages: readonly PageMessage[];
  /** Before the way to a field, for a page that has to open its place first. Closed sections and hidden tabs of Lozema open by themselves. */
  onReveal?: ((message: PageMessage) => void | Promise<void>) | undefined;
  /** Adds a button to the messages that lead to no field. One with a field leaves when the field is right. */
  onDismiss?: ((message: PageMessage) => void) | undefined;
}

/** `2 errors and 3 more` */
const summaryOf = (messages: readonly PageMessage[], reader: Reader) => {
  const [first] = messages;
  if (!first) return words[reader.language].none;
  const worst = messages.filter(one => toneOf(one) === toneOf(first)).length;
  const others = messages.length - worst;
  return `${formatCount(worst, toneCounts[toneOf(first)], reader)}${others ? ` ${formatCount(others, more, reader)}` : ''}`;
};

function MessageList({ messages, onGo, onDismiss }: { messages: readonly PageMessage[]; onGo: (message: PageMessage) => void; onDismiss: MessageCenterProps['onDismiss'] }) {
  const reader = useReader();
  const { language } = reader;
  const t = words[language];
  const [chosen, setChosen] = useState<MessageTone | 'all'>('all');
  const box = useRef<HTMLDivElement>(null);
  /* The place of the message that was taken out. The next one takes the focus, or the list itself. */
  const removed = useRef<{ index: number; key: string } | null>(null);
  useEffect(() => {
    if (removed.current === null || messages.some(one => keyOf(one) === removed.current?.key)) return;
    const buttons = box.current?.querySelectorAll<HTMLElement>('.lz-message > .lz-btn') ?? [];
    (buttons[Math.min(removed.current.index, buttons.length - 1)] ?? box.current)?.focus();
    removed.current = null;
  });
  const present = TONES.filter(tone => messages.some(one => toneOf(one) === tone));
  /* The last message of the chosen kind may have been solved. */
  const filter = chosen !== 'all' && present.length > 1 && present.includes(chosen) ? chosen : 'all';
  const shown = filter === 'all' ? messages : messages.filter(one => toneOf(one) === filter);
  const canDismiss = (message: PageMessage) => onDismiss && !message.fieldId;
  return (
    <div ref={box} className="lz-messages" tabIndex={-1}>
      {present.length > 1 ? (
        <SegmentedControl<MessageTone | 'all'>
          label={t.kinds} value={filter} onChange={setChosen}
          items={[{ value: 'all', text: t.all, count: formatNumber(messages.length, reader) }, ...present.map(tone => ({ value: tone, text: toneNames[language][tone], icon: ICONS[tone], iconOnly: true, count: formatNumber(messages.filter(one => toneOf(one) === tone).length, reader) }))]}
        />
      ) : null}
      {shown.length ? (
        <ul>
          {shown.map(message => {
            const tone = toneOf(message);
            return (
              <li key={keyOf(message)} className={`lz-message lz-message-${tone}`}>
                <Icon name={ICONS[tone]} />
                <div>
                  <span className="lz-sr">{toneName[language][tone]}: </span>
                  {message.fieldId ? (
                    <a href={`#${message.fieldId}`} onClick={event => { event.preventDefault(); onGo(message); }}>{message.message}</a>
                  ) : message.href ? <a href={message.href}>{message.message}</a> : <span>{message.message}</span>}
                  {message.place ? <span className="lz-muted">{message.place}</span> : null}
                  {message.details ? <details><summary>{t.details}</summary><div>{message.details}</div></details> : null}
                </div>
                {canDismiss(message) ? (
                  <IconButton icon="x" size="sm" label={t.dismiss.replace('#', () => message.message)} onClick={() => {
                    removed.current = { index: shown.filter(canDismiss).indexOf(message), key: keyOf(message) };
                    onDismiss?.(message);
                  }} />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="lz-muted">{t.none}</p>}
    </div>
  );
}

/** Tells the button that its panel is open, so that it does not go away under it. */
function Held({ onHeld }: { onHeld: (isHeld: boolean) => void }) {
  useEffect(() => {
    onHeld(true);
    return () => onHeld(false);
  }, [onHeld]);
  return null;
}

/** One button for everything a page has to say: how many errors, warnings and other messages there are, and a list that leads to each place. Without messages it is not there. */
export function MessageCenter({ messages, onReveal, onDismiss }: MessageCenterProps) {
  const reader = useReader();
  const all = inOrder(messages);
  const summary = summaryOf(all, reader);
  /* What stood there from the start is not read out, only what changes. */
  const [said, setSaid] = useState({ summary, isNew: false });
  if (said.summary !== summary) setSaid({ summary, isNew: true });
  const [isOpen, setOpen] = useState(false);
  const [hasFocus, setFocus] = useState(false);
  const go = async (message: PageMessage) => {
    await onReveal?.(message);
    revealField(message.fieldId!);
  };
  return (
    <>
      {/* The last message may leave while the list is open or the button has the focus. */}
      {all.length || isOpen || hasFocus ? (
        <PopoverButton
          icon={all[0] ? ICONS[toneOf(all[0])] : 'done'} label={summary} heading={words[reader.language].title}
          className={`lz-messages-button lz-message-${all[0] ? toneOf(all[0]) : 'success'}`}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        >
          {close => (
            <>
              <Held onHeld={setOpen} />
              <MessageList messages={all} onDismiss={onDismiss} onGo={message => { close(); void go(message); }} />
            </>
          )}
        </PopoverButton>
      ) : null}
      <output className="lz-sr">{said.isNew ? said.summary : ''}</output>
    </>
  );
}
