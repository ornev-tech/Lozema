/** @jsxImportSource react */
import { formatCount, formatNumber, type CountForms, type Language } from '@lozema/core';
import { Fragment, useId, useState, type ReactNode } from 'react';
import { EmptyState, Icon, Skeleton, Switch, useReader } from '../index';
import { classes } from '../shared/styles';

const words = {
  ar: { only: 'الفروق فقط', none: 'لا سجلات للمقارنة', same: 'السجلات متطابقة في كل الحقول.', differs: 'مختلف', empty: 'فارغ', yes: 'نعم', no: 'لا', field: 'الحقل' },
  en: { only: 'Only what differs', none: 'No records to compare', same: 'The records are the same in every field.', differs: 'Differs', empty: 'Empty', yes: 'Yes', no: 'No', field: 'Field' },
} satisfies Record<Language, Record<string, string>>;
const differences: CountForms = {
  ar: { zero: 'لا فروق', one: 'فرق واحد', two: 'فرقان', few: '# فروق', many: '# فرقًا', other: '# فرق' },
  en: { one: '# difference', other: '# differences' },
};

export type ComparisonValue = string | number | boolean | null | undefined;
export interface ComparedRecord {
  id: string;
  title: string;
  /** Such as the day of a version. */
  detail?: ReactNode;
}
export interface ComparisonField {
  id: string;
  label: string;
  /** Fields with the same group stand together under its name. */
  group?: string | undefined;
  /** One value for each record, in the order of the records. */
  values: readonly ComparisonValue[];
  /** How a value is written, such as an amount. What is compared stays the value itself. */
  show?: ((value: Exclude<ComparisonValue, null | undefined>) => ReactNode) | undefined;
}
export interface ComparisonProps {
  /** What is compared, such as "Two versions of the order". */
  label: string;
  /** Two or more. The others are compared with the first one. */
  records: readonly ComparedRecord[];
  fields: readonly ComparisonField[];
  /** Starts with the fields that differ alone. */
  defaultOnlyDifferences?: boolean | undefined;
  loading?: boolean | undefined;
}

const plain = (value: ComparisonValue) => (value === undefined || value === '' ? null : value);

/** Two or more whole records beside each other, with a mark on everything that differs from the first one. */
export function ComparisonViewer({ label, records, fields, defaultOnlyDifferences = false, loading = false }: ComparisonProps) {
  const reader = useReader();
  const id = useId();
  const own = words[reader.language];
  const [isShort, setShort] = useState(defaultOnlyDifferences);
  if (loading) return <Skeleton shape="record" />;
  if (records.length < 2 || !fields.length) return <EmptyState kind="noData" title={own.none} />;
  const differs = (field: ComparisonField, at: number) => plain(field.values[at]) !== plain(field.values[0]);
  const isDifferent = (field: ComparisonField) => records.some((_, at) => differs(field, at));
  const count = fields.filter(isDifferent).length;
  const shown = isShort ? fields.filter(isDifferent) : fields;
  const groups = [...new Set(shown.map(field => field.group))];
  const write = (field: ComparisonField, at: number) => {
    const value = plain(field.values[at]);
    if (value === null) return <span className="lz-muted">{own.empty}</span>;
    if (field.show) return field.show(value);
    return typeof value === 'number' ? <bdi className="lz-num">{formatNumber(value, reader)}</bdi> : typeof value === 'boolean' ? own[value ? 'yes' : 'no'] : <bdi>{value}</bdi>;
  };
  return (
    <div className="lz-compare">
      <div className="lz-compare-head">
        <strong id={id}>{label}</strong>
        <output>{formatCount(count, differences, reader)}</output>
        {count ? <Switch label={own.only} checked={isShort} onChange={setShort} /> : null}
      </div>
      {shown.length ? (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard
        <section className="lz-compare-box" tabIndex={0} aria-labelledby={id}>
          <table>
            <thead>
              <tr>
                <th scope="col"><span className="lz-sr">{own.field}</span></th>
                {records.map(record => <th key={record.id} scope="col"><bdi>{record.title}</bdi>{record.detail ? <span className="lz-muted">{record.detail}</span> : null}</th>)}
              </tr>
            </thead>
            {groups.map(group => (
              <Fragment key={group ?? ''}>
                {group === undefined ? null : <tbody><tr><th scope="colgroup" colSpan={records.length + 1} className="lz-compare-group">{group}</th></tr></tbody>}
                <tbody>
                  {shown.filter(field => field.group === group).map(field => (
                    <tr key={field.id}>
                      <th scope="row">{field.label}</th>
                      {records.map((record, at) => {
                        const isOther = differs(field, at);
                        return <td key={record.id} className={classes(isOther && 'lz-compare-other')}>{isOther ? <><Icon name="edit" /><span className="lz-sr">{own.differs}: </span></> : null}<span>{write(field, at)}</span></td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </Fragment>
            ))}
          </table>
        </section>
      ) : <p className="lz-muted">{own.same}</p>}
      {count === 0 && shown.length ? <p className="lz-muted">{own.same}</p> : null}
    </div>
  );
}
