/** @jsxImportSource react */
import { fromMoment } from '@lozema/core';
import { useEffect, useState, type ReactNode } from 'react';
import { DatePicker, Field, NumberInput, Select, TextInput, useDateSettings, useFieldLink, useOwnHint, useReader, type DateRange } from '../index';
import { describeRange, describeRule, MOST, readDateRule, resolveRange, type DateRule, type DateUnit } from './rules';
import { sentences, useWords } from './words';

const FIXED = ['this-day', 'previous-day', 'following-day', 'this-week', 'this-month', 'this-quarter', 'this-year', 'previous-week', 'previous-month', 'previous-quarter', 'previous-year', 'following-week', 'following-month', 'following-quarter', 'following-year', 'toDate-week', 'toDate-month', 'toDate-quarter', 'toDate-year'] as const;
const OPEN = ['last', 'next', 'around', 'between', 'since', 'until'] as const;
/** One line of the list: a rule that is complete, such as `this-month`, or one that asks for a number or a date, such as `last`. */
export type DateOffer = (typeof FIXED)[number] | (typeof OPEN)[number];
const UNITS: readonly DateUnit[] = ['day', 'week', 'month', 'quarter', 'year'];

const today = (now: string | undefined, zone: string | undefined) => fromMoment(now ?? new Date().toISOString(), zone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone).date;

/** The dates of a rule today, renewed when the day changes while the page is open. It uses the first day of the week and the time zone of `LozemaProvider`. Without a rule both ends are open. */
export const useDateRule = (rule: DateRule | null): DateRange => {
  const { now, timeZone, weekStart } = useDateSettings();
  const [day, setDay] = useState(() => today(now, timeZone));
  const current = now ? today(now, timeZone) : day;
  useEffect(() => {
    if (now) return undefined;
    const look = () => setDay(today(undefined, timeZone));
    look();
    const timer = setInterval(look, 60_000);
    return () => clearInterval(timer);
  }, [now, timeZone]);
  return rule ? resolveRange(rule, current, weekStart) : { from: null, to: null };
};

export interface DynamicDateRangeProps {
  /** The rule, to be saved as it is. `null` is any date. */
  value: DateRule | null;
  /** `isComplete` is `false` while a number or a date is missing or wrong. Do not save or search then: `value` is `null`, as for any date. */
  onChange: (value: DateRule | null, isComplete: boolean) => void;
  /** The lines of the list, in their usual order. Without it all of them. */
  offers?: readonly DateOffer[] | undefined;
  /** Rules with a name of their own, such as a fiscal year. They stand first. */
  own?: readonly { text: string; rule: DateRule }[] | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
}

/** What is chosen and typed, also while it is no rule yet. */
interface Draft {
  offer: string;
  count: number | null;
  unit: DateUnit;
  before: number | null;
  after: number | null;
  date: string | null;
  from: string | null;
  to: string | null;
  sent: DateRule | null;
}
const isSame = (one: DateRule | null, other: DateRule | null) => JSON.stringify(readDateRule(one)) === JSON.stringify(readDateRule(other));
const isOpen = (offer: string): offer is (typeof OPEN)[number] => (OPEN as readonly string[]).includes(offer);
const ruleOf = ({ offer, ...parts }: Draft): DateRule | null => {
  const [kind, unit] = offer.split('-');
  return readDateRule({ ...parts, kind, unit: unit ?? parts.unit });
};

/** A period that moves with the calendar, such as the last 30 days or this quarter. Put it in a `Field` with `group`, which gives it its name. */
export function DynamicDateRange({ value, onChange, offers, own = [], disabled, readOnly = false }: DynamicDateRangeProps) {
  const words = useWords();
  const reader = useReader();
  const range = useDateRule(value);
  const { field } = useFieldLink();
  const [kept, setKept] = useState<Draft | null>(null);
  const [hasLeft, setLeft] = useState(false);
  const start: Draft = { offer: value ? ('unit' in value && !('count' in value) ? `${value.kind}-${value.unit}` : value.kind) : '', count: 7, unit: 'day', before: 7, after: 7, date: range.from ?? range.to, ...range, ...value, sent: value };
  const draft = kept && isSame(kept.sent, value) ? kept : start;
  const ready = own.findIndex(({ rule }) => value !== null && isSame(rule, value));
  const inWords = value ? describeRule(value, reader) : sentences[reader.language].any;
  const dates = describeRange(range, reader);
  useOwnHint(value && dates !== inWords ? dates : null);

  const put = (change: Partial<Draft>) => {
    const next = { ...draft, ...change };
    const rule = ruleOf(next);
    setKept({ ...next, sent: rule });
    onChange(rule, rule !== null || next.offer === '');
  };
  const choose = (offer: string | null) => {
    setLeft(false);
    const named = own[Number(offer?.split('own-')[1])];
    if (named) {
      setKept(null);
      onChange(named.rule, true);
    } else put({ offer: offer ?? '' });
  };
  if (readOnly) return <Field label={<span className="lz-sr">{words.period}</span>}><TextInput readOnly dir="auto" value={ready < 0 ? inWords : own[ready]!.text} /></Field>;

  const isOffered = (offer: DateOffer) => !offers || offers.includes(offer) || offer === draft.offer;
  const items = [
    ...own.map(({ text }, at) => ({ value: `own-${at}`, text, group: words.own })),
    ...FIXED.filter(isOffered).map(offer => ({ value: offer as string, text: sentences[reader.language][offer], group: words[offer.endsWith('-day') ? 'at-day' : (`at-${offer.split('-')[0]}` as 'at-this')] })),
    ...OPEN.filter(isOffered).map(offer => ({ value: offer as string, text: words[offer], group: words[offer === 'last' || offer === 'next' || offer === 'around' ? 'at-counted' : 'at-fixed'] })),
  ];
  const part = (label: string, problem: string | null, control: ReactNode) => <Field key={label} label={label} error={hasLeft ? problem : null}>{control}</Field>;
  const number = (name: 'count' | 'before' | 'after', min: number) => part(words[name], draft[name] === null ? words.number : null, <NumberInput steps decimals={0} min={min} max={MOST} disabled={disabled} value={draft[name]} onChange={next => put({ [name]: next })} />);
  const day = (name: 'date' | 'from' | 'to') => part(words[name], draft[name] === null ? words.missing : name === 'to' && draft.from !== null && draft.to! < draft.from ? words.order : null, <DatePicker disabled={disabled} value={draft[name]} onChange={next => put({ [name]: next })} />);
  const offer = ready < 0 ? draft.offer : '';
  return (
    <>
      <Field label={<span className="lz-sr">{words.period}</span>}>
        <Select disabled={disabled} items={items} value={ready < 0 ? draft.offer || null : `own-${ready}`} placeholder={sentences[reader.language].any} aria-required={field?.required || undefined} onChange={choose} />
      </Field>
      {isOpen(offer) ? (
        <div className="lz-pair" onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setLeft(true);
        }}>
          {offer === 'around' ? [number('before', 0), number('after', 0)]
            : offer === 'between' ? [day('from'), day('to')]
              : offer === 'since' || offer === 'until' ? day('date')
                : [number('count', 1), part(words.unit, null, <Select disabled={disabled} items={UNITS.map(unit => ({ value: unit, text: words[unit] }))} value={draft.unit} onChange={unit => unit && put({ unit })} />)]}
        </div>
      ) : null}
    </>
  );
}
