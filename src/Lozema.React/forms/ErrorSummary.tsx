/** @jsxImportSource react */
import { formatCount, type CountForms } from '@lozema/core';
import { useEffect, useId, useRef } from 'react';
import { Icon } from '../shared/Icon';
import { useReader } from '../shared/reader';
import { revealField } from '../shared/reveal';

export interface FormError {
  /** The `id` of the `Field`. An error of the whole form has none. */
  fieldId?: string | undefined;
  message: string;
}
export interface ErrorSummaryProps {
  /** Errors found in the browser and those that the server sent back, in the order of the fields. */
  errors: readonly FormError[];
  /** Count the failed saves here. The list takes the focus after each one, and a screen reader reads it once. */
  attempt?: number | undefined;
}

const ERRORS: CountForms = {
  ar: { zero: 'لا أخطاء', one: 'يوجد خطأ واحد', two: 'يوجد خطآن', few: 'توجد # أخطاء', many: 'يوجد # خطأً', other: 'يوجد # خطأ' },
  en: { one: 'There is 1 error', other: 'There are # errors' },
};

/** All errors of a form in one list above it. Each one leads to its field, also into a closed section or a hidden tab. */
export function ErrorSummary({ errors, attempt = 0 }: ErrorSummaryProps) {
  const reader = useReader();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const focused = useRef(0);
  const hasErrors = errors.length > 0;
  useEffect(() => {
    if (!hasErrors || attempt === focused.current) return;
    focused.current = attempt;
    box.current?.focus();
  }, [attempt, hasErrors]);
  if (!hasErrors) return null;
  return (
    <section ref={box} className="lz-callout lz-callout-danger lz-errors" tabIndex={-1} aria-labelledby={`${id}-title`} aria-describedby={`${id}-list`}>
      <Icon name="stop" />
      <div>
        <strong id={`${id}-title`}>{formatCount(errors.length, ERRORS, reader)}</strong>
        <ul id={`${id}-list`}>
          {errors.map(({ fieldId, message }) => (
            <li key={`${fieldId} ${message}`}>
              {fieldId ? (
                <a
                  href={`#${fieldId}`}
                  onClick={event => {
                    event.preventDefault();
                    revealField(fieldId);
                  }}
                >
                  {message}
                </a>
              ) : (
                message
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
