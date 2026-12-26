/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useReader, useTexts } from '../shared/reader';
import { useOwnError } from './Field';

/** From here on the counter is also read out. */
const NEAR = 0.9;

export interface LetterCountProps {
  /** The text of the field. */
  value: string;
  /** The most letters. Longer text is kept and marked as an error, so do not give the field its own `maxLength`. */
  max: number;
  /** Links the number to a field that names it in `aria-describedby`. */
  id?: string | undefined;
}

/** Counts the letters of the field it stands in. `TextArea` brings its own. */
export function LetterCount({ value, max, id }: LetterCountProps) {
  const reader = useReader();
  const texts = useTexts();
  const number = (count: number) => formatNumber(count, reader);
  const left = max - value.length;
  useOwnError(left < 0 ? texts.tooLong.replace('#', number(-left)) : null);
  return (
    <span className="lz-field-hint lz-field-count">
      <bdi className="lz-num lz-ltr" id={id}>
        {number(value.length)} / {number(max)}
      </bdi>
      <output className="lz-sr">{left >= 0 && value.length >= max * NEAR ? texts.lettersLeft.replace('#', number(left)) : ''}</output>
    </span>
  );
}
