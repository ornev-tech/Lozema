/** @jsxImportSource react */
import { createContext, useContext, useEffect, useId, useMemo, useState, type AriaAttributes, type ReactNode } from 'react';
import { Icon } from '../shared/Icon';
import { useTexts } from '../shared/reader';
import { classes } from '../shared/styles';

interface FieldLink {
  id: string;
  labelId: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
  /** An error that the control finds by itself, such as text in a number field. It comes before the error of the page. */
  report: (error: string | null) => void;
  /** What the control wants to say in the hint, such as its limits. */
  explain: (hint: string | null) => void;
}
const FieldContext = createContext<FieldLink | null>(null);

export interface FieldProps {
  /** The id of the control. An error summary leads to it. */
  id?: string | undefined;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Something unusual that may still be saved, such as a price below the cost. An error takes its place. */
  warning?: ReactNode;
  required?: boolean | undefined;
  /** `start` puts the label beside the control from 768px on. */
  layout?: 'top' | 'start' | undefined;
  /** For several controls with one name: a code in boxes, check boxes, radio buttons. */
  group?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}

/** A name, a hint and an error around one control. The control inside is linked to them by itself. */
export function Field({ id: ownId, label, hint, error, warning, required = false, layout = 'top', group = false, className, children }: FieldProps) {
  const texts = useTexts();
  const newId = useId();
  const id = ownId ?? newId;
  const [ownError, report] = useState<string | null>(null);
  const [ownHint, explain] = useState<string | null>(null);
  const shownError = ownError ?? (error || null);
  const hasHint = Boolean(hint) || ownHint !== null;
  const invalid = shownError !== null;
  const message = shownError ?? warning;
  const [labelId, hintId, errorId] = [`${id}-label`, `${id}-hint`, `${id}-error`];
  const describedBy = classes(hasHint && hintId, Boolean(message) && errorId) || undefined;
  const link = useMemo(() => ({ id, labelId, describedBy, invalid, required, report, explain }), [id, labelId, describedBy, invalid, required]);
  const name = (
    <>
      {label}
      {required ? <span className="lz-muted"> ({texts.required})</span> : null}
    </>
  );
  const content = (
    <FieldContext value={link}>
      {children}
      {hasHint ? (
        <span className="lz-field-hint" id={hintId}>
          {hint}
          {hint && ownHint ? ' ' : null}
          {ownHint}
        </span>
      ) : null}
      {message ? (
        <span className={classes('lz-field-error', !invalid && 'lz-field-warning')} id={errorId}>
          <Icon name={invalid ? 'stop' : 'alert'} />
          <span>{message}</span>
        </span>
      ) : null}
    </FieldContext>
  );
  if (group)
    return (
      <fieldset id={id} className={classes('lz-field', className)} aria-describedby={describedBy}>
        <legend id={labelId}>{name}</legend>
        {content}
      </fieldset>
    );
  return (
    <div className={classes('lz-field', layout === 'start' && 'lz-field-start', className)}>
      <label htmlFor={id} id={labelId}>
        {name}
      </label>
      {content}
    </div>
  );
}

type Own = AriaAttributes & { id?: string | undefined };

/** The attributes that tie a control to the field around it. What the control was given itself comes first. */
export const useFieldLink = (own: Own = {}) => {
  const link = useContext(FieldContext);
  return {
    field: link,
    aria: {
      id: own.id ?? link?.id,
      'aria-describedby': classes(own['aria-describedby'], link?.describedBy) || undefined,
      'aria-invalid': own['aria-invalid'] ?? (link?.invalid || undefined),
      'aria-required': own['aria-required'] ?? (link?.required || undefined),
    },
  };
};

/** Shows an error that the control found, and clears it when the control goes away. */
export const useOwnError = (error: string | null) => {
  const report = useContext(FieldContext)?.report;
  useEffect(() => {
    report?.(error);
    return () => report?.(null);
  }, [report, error]);
};
export const useOwnHint = (hint: string | null) => {
  const explain = useContext(FieldContext)?.explain;
  useEffect(() => {
    explain?.(hint);
    return () => explain?.(null);
  }, [explain, hint]);
};
