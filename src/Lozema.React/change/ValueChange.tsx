/** @jsxImportSource react */
import { formatDate, formatDateTime, formatNumber, fromMoment, type Reader } from '@lozema/core';
import { useZone } from '../dates/useDates';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import type { Texts } from '../shared/texts';

export type ChangeValue = string | number | boolean | null;

export interface ValueChangeProps {
  /** The value before the change. `null` and `''` mean that the field was empty. Leave it out when there was no earlier value, as in a new record. */
  before?: ChangeValue | undefined;
  /** The value after the change. `null` and `''` mean that the value was removed. */
  after: ChangeValue;
  /**
   * `date` takes ISO dates and shows them in the format of the reader; one that ends in Z or an offset is shown in the time zone of the page.
   * `code` is always read from left to right. `secret` says that the value changed and never shows it.
   */
  type?: 'text' | 'number' | 'date' | 'code' | 'secret' | undefined;
  /** Replaces the built-in display, such as the name of a status. It is not asked for empty values. */
  format?: ((value: Exclude<ChangeValue, null>) => string) | undefined;
  /** Shows long values in full instead of cutting them. */
  wrap?: boolean | undefined;
}

type Known = Exclude<ChangeValue, null>;
/* Up to this many letters a value is never cut in favor of the other one. */
const SHORT = 16;

const isEmpty = (value: ChangeValue): value is null | '' => value === null || value === '';
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value));

const isMoment = (value: string): boolean => /T.*(?:Z|[+-]\d{2}:?\d{2})$/.test(value);

const showDate = (value: string, reader: Reader, zone: string): string => {
  if (value.length <= 10) return formatDate(value, reader);
  if (!isMoment(value)) return formatDateTime(value, reader);
  const { date, time } = fromMoment(value, zone);
  return formatDateTime(`${date}T${time}`, reader);
};

const show = (value: Known, type: ValueChangeProps['type'], reader: Reader, texts: Texts, zone: string): string => {
  if (typeof value === 'boolean') return value ? texts.yes : texts.no;
  if (typeof value === 'number') return formatNumber(value, reader, { maximumFractionDigits: 20 });
  /* A date that cannot be read is shown as it was saved: an audit entry never hides what is in it. */
  if (type === 'date' && isDate(value)) return showDate(value, reader, zone);
  return value.trim() === '' ? texts.onlySpaces : value;
};

/** What a field was and what it is now. The arrow points to the new value in both directions. */
export function ValueChange({ before, after, type = 'text', format, wrap }: ValueChangeProps) {
  const reader = useReader();
  const texts = useTexts();
  const zone = useZone();
  const shown = (value: Known) => (format ? format(value) : show(value, type, reader, texts, zone));
  const isShort = (value: Known) => shown(value).length <= SHORT || undefined;
  const text = (value: Known) => <bdi className={classes((type === 'number' || type === 'date' || typeof value === 'number') && 'lz-num', type !== 'text' && 'lz-ltr') || undefined}>{shown(value)}</bdi>;
  const className = classes('lz-change', wrap && 'lz-change-wrap');
  if (type === 'secret') return <span className={classes(className, 'lz-change-none')}>{texts.secretChanged}</span>;
  if (before === undefined) return <span className={className}>{isEmpty(after) ? <span className="lz-change-none">{texts.empty}</span> : text(after)}</span>;
  return (
    <span className={className}>
      <span className="lz-sr">{texts.from} </span>
      {isEmpty(before) ? <span className="lz-change-none">{texts.empty}</span> : <del className={isShort(before) && 'lz-change-short'}>{text(before)}</del>}
      <Icon name="arrow" />
      <span className="lz-sr"> {texts.to} </span>
      {isEmpty(after) ? <span className="lz-change-none">{isEmpty(before) ? texts.empty : texts.removed}</span> : <ins className={isShort(after) && 'lz-change-short'}>{text(after)}</ins>}
    </span>
  );
}
