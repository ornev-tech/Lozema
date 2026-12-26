/** @jsxImportSource react */
import { LozemaProvider, ValueChange, type ChangeValue, type ValueChangeProps } from '@lozema/react';
import entries from '../../../tests/browser/data/audit-entries.json';
import type { Example } from './main';
import { Part } from './Part';

export const change: Example = t => {
  const rows: [string, ValueChangeProps][] = [
    [t('الحالة', 'Status'), { before: t('مسودة', 'Draft'), after: t('متاح', 'On sale') }],
    [t('السعر', 'Price'), { before: 1120, after: 1090.5, type: 'number' }],
    [t('الرصيد', 'Balance'), { before: 250, after: -1250, type: 'number' }],
    [t('تاريخ الشحن', 'Shipping date'), { before: '2026-12-22T10:30', after: '2026-12-24T09:00', type: 'date' }],
    [t('الاسم', 'Name'), { before: 'Mesh Chair (2026)', after: 'كرسي شبكي (2026)' }],
    [t('الرمز', 'Code'), { before: 'FU-1007', after: 'FU-1007/B', type: 'code' }],
    [t('الوصف (أضيف)', 'Description (added)'), { before: null, after: t('كرسي مكتب بظهر شبكي', 'Office chair with a mesh back') }],
    [t('المورد (حُذف)', 'Supplier (removed)'), { before: t('شركة النور', 'Al Noor Trading'), after: null }],
    [t('منشور', 'Published'), { before: false, after: true }],
    [t('سجل جديد', 'New record'), { after: t('كرسي مكتب', 'Office chair') }],
  ];
  const long = t('كرسي مكتب بظهر شبكي ومسند ذراعين قابل للتعديل وقاعدة معدنية بخمس عجلات مناسبة للأرضيات الصلبة', 'Office chair with a mesh back, adjustable arms and a metal base on five wheels that suit hard floors');
  return (
    <>
      <h1>{t('القيمة السابقة والجديدة', 'Old and new value')}</h1>
      <Part title={t('في جدول', 'In a table')} wide>
        <table>
          <tbody>
            {rows.map(([name, props]) => (
              <tr key={name}>
                <th scope="row" className="lib-name">
                  {name}
                </th>
                <td>
                  <ValueChange {...props} wrap />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Part>
      <Part title={t('نص طويل', 'Long text')} wide>
        <p>
          <ValueChange before={long} after={t('كرسي', 'Chair')} />
        </p>
        <p>
          <ValueChange before={long} after={t('كرسي', 'Chair')} wrap />
        </p>
      </Part>
    </>
  );
};

/* Twelve values that pull text in different directions. Each of them changes into each other one: 132 pairs. Then every value from and to empty. */
const values = ['مسودة', 'On sale', '1,120.00', '-1,250.00', '22/12/2026 10:30', '+966 11 234 5678', 'FU-1007/B', 'كرسي شبكي (2026)', 'Mesh Chair (كبير)', 'name@example.com', '15% خصم', '10 × 20 سم'];

export const changePairs: Example = t => (
  <>
    <h1>{t('132 زوجًا', '132 pairs')}</h1>
    <ul className="lib-pairs">
      {values.flatMap(before => values.filter(after => after !== before).map(after => <li key={`${before} ${after}`} data-before={before} data-after={after}><ValueChange before={before} after={after} /></li>))}
      {values.flatMap(value => [<li key={`${value} added`} data-before="" data-after={value}><ValueChange before="" after={value} /></li>, <li key={`${value} removed`} data-before={value} data-after=""><ValueChange before={value} after={null} /></li>])}
    </ul>
    {/* The same values on their own, for comparison. */}
    <ul className="lib-alone">
      {values.map(value => <li key={value} data-value={value}><bdi>{value}</bdi></li>)}
    </ul>
  </>
);

interface AuditChange {
  Field: string;
  Type: string;
  Old?: ChangeValue;
  New?: ChangeValue;
  OldText?: string;
  NewText?: string;
}
const TYPES: Record<string, ValueChangeProps['type']> = { number: 'number', date: 'date', secret: 'secret' };

/* Entries that the server really saved. A missing value was empty; a new record had no earlier value. */
export const changeAudit: Example = t => (
  <LozemaProvider language={t('ar', 'en') === 'ar' ? 'ar' : 'en'} dates={{ timeZone: 'Asia/Riyadh' }}>
    <h1>{t('سجل التدقيق', 'Audit entries')}</h1>
    <ul className="lib-pairs">
      {(entries as { Action: string; Changes: AuditChange[] }[]).flatMap(({ Action, Changes }, entry) =>
        Changes.map(({ Field, Type, Old = null, New = null, OldText, NewText }) => (
          <li key={`${entry} ${Field}`} data-field={`${entry} ${Field}`}>
            <ValueChange before={Action === 'Insert' ? undefined : (OldText ?? Old)} after={NewText ?? New} type={TYPES[Type]} />
          </li>
        )),
      )}
    </ul>
  </LozemaProvider>
);
