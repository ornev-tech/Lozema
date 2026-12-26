/** @jsxImportSource react */
import { arrowStep, formatCount, formatNumber, isRtl } from '@lozema/core';
import { useId, type KeyboardEvent } from 'react';
import { Icon, IconButton, useFieldLink, useReader } from '../index';
import { reviews, useWords } from './words';

const MOST = 5;
const stars = Array.from({ length: MOST }, (_, at) => at + 1);

export interface RatingProps {
  /** Up to 5, or null when nobody rated. An average, such as 4.3, is only for showing. */
  value: number | null;
  /** Left out, the rating is only shown. */
  onChange?: ((value: number | null) => void) | undefined;
  /** For a shown average: how many people rated. */
  count?: number | undefined;
  /** Half stars can be entered too. */
  half?: boolean | undefined;
  /** A button takes the rating back. */
  clearable?: boolean | undefined;
  disabled?: boolean | undefined;
}

/** A score from one to five stars. To enter one put it in a `Field` with `group`, which gives it its name. */
export function Rating({ value, onChange, count, half = false, clearable = false, disabled }: RatingProps) {
  const reader = useReader();
  const words = useWords();
  const name = useId();
  const { field } = useFieldLink();
  const said = (score: number) => words.score.replace('#', formatNumber(score, reader, { maximumFractionDigits: 1 })).replace('%', formatNumber(MOST, reader));

  if (!onChange) {
    if (value === null) return <span className="lz-muted">{words.noScore}</span>;
    const full = Math.max(0, Math.min(1, value / MOST)) * 100;
    return (
      <span className="lz-rating">
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- five icons that say one thing together */}
        <span className="lz-rating-shown" role="img" aria-label={said(value)}>
          <span>{stars.map(star => <Icon key={star} name="star" />)}</span>
          <span className="lz-rating-on" style={{ inlineSize: `${full}%` }}>{stars.map(star => <Icon key={star} name="star" />)}</span>
        </span>
        <bdi className="lz-num" aria-hidden="true">{formatNumber(value, reader, { maximumFractionDigits: 1 })}</bdi>
        {count === undefined ? null : <bdi className="lz-muted">{formatCount(count, reviews, reader)}</bdi>}
      </span>
    );
  }

  const least = half ? 0.5 : 1;
  /* Browsers do not agree on what Left and Right mean from right to left. Here they follow the screen. */
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!step || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    const next = Math.max(least, Math.min(MOST, Number(event.target.value) + step * least));
    event.currentTarget.querySelector<HTMLInputElement>(`input[value="${next}"]`)?.focus();
    onChange(next);
  };
  return (
    <span className="lz-rating">
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys belong to the native inputs inside */}
      <span className="lz-rating-stars" onKeyDown={onKeyDown}>
        {stars.map(star => (
          <span key={star} className="lz-rating-star">
            <Icon name="star" />
            {value !== null && star - 0.5 <= value ? <span className={star <= value ? 'lz-rating-on' : 'lz-rating-on lz-rating-half'}><Icon name="star" /></span> : null}
            {(half ? [star - 0.5, star] : [star]).map(score => <input key={score} type="radio" name={name} value={score} checked={value === score} disabled={disabled} required={field?.required} aria-label={said(score)} onChange={() => onChange(score)} />)}
          </span>
        ))}
      </span>
      <span className="lz-muted" aria-hidden="true">{value === null ? words.noScore : <bdi className="lz-num">{said(value)}</bdi>}</span>
      {clearable && value !== null ? <IconButton icon="x" label={words.clearScore} disabled={disabled} onClick={() => onChange(null)} /> : null}
    </span>
  );
}
