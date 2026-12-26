/** @jsxImportSource react */
import { Button } from '../actions/Button';
import { Field, type FieldProps } from '../fields/Field';
import { Icon } from '../shared/Icon';
import { useTexts } from '../shared/reader';

export interface SettingRowProps extends Omit<FieldProps, 'layout' | 'className' | 'required'> {
  /** What applies when nobody changes it. Shown while the value differs from it. */
  defaultText?: string | undefined;
  /** Returns to that value. */
  onReset?: (() => void) | undefined;
  /** Why it cannot be changed here. Turn the control off too. */
  locked?: string | undefined;
}

/** One setting: its name and a hint at the start, its control at the end, and under them on a phone. */
export function SettingRow({ defaultText, onReset, locked, children, ...field }: SettingRowProps) {
  const texts = useTexts();
  return (
    <Field {...field} className="lz-setting">
      <div className="lz-setting-control">{children}</div>
      {defaultText || locked ? (
        <div className="lz-setting-note">
          {locked ? (
            <>
              <Icon name="lock" />
              <span><span className="lz-sr">{texts.locked}: </span>{locked}</span>
            </>
          ) : (
            <>
              <span>{texts.defaultValue.replace('#', defaultText ?? '')}</span>
              {onReset ? <Button size="sm" variant="quiet" onClick={onReset}>{texts.useDefault}</Button> : null}
            </>
          )}
        </div>
      ) : null}
    </Field>
  );
}
