/** @jsxImportSource react */
/* The second inventory: the components beyond the 172, measured in the same way and never together with them. */
import { formatNumber, type Language } from '@lozema/core';
import { Badge } from '@lozema/react';
import type { CoverageData } from './Dashboard';
import { classes } from './classes';

export function Additions({ data, language }: { data: CoverageData['additions']; language: Language }) {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const number = (value: number) => <bdi className="lz-num">{formatNumber(value, { language, digits: 'latn' })}</bdi>;
  const nameOf = new Map(data.measures.map(one => [one.id, one[language]]));
  return (
    <section className="lib-part" aria-labelledby="additions">
      <h2 id="additions">{t('المكونات الجديدة', 'New components')}</h2>
      <p className="lz-muted">{t('حصر ثانٍ لما زاد على الـ172. يُقاس بالمقاييس نفسها وحده، ولا يدخل في أي رقم أعلاه.', 'A second inventory of what goes beyond the 172. It has the same measures, by itself, and is in none of the numbers above.')}</p>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section className="lib-scroll" tabIndex={0} aria-label={t('مقاييس المكونات الجديدة', 'Measures of the new components')}>
        <table className="site-table">
          <thead><tr><th scope="col">{t('المقياس', 'Measure')}</th><th scope="col">{t('تم', 'Done')}</th><th scope="col">{t('من', 'Of')}</th></tr></thead>
          <tbody>{data.measures.map(one => <tr key={one.id}><th scope="row">{one[language]}</th><td>{number(one.done)}</td><td>{number(one.of)}</td></tr>)}</tbody>
        </table>
      </section>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- as above */}
      <section className="lib-scroll" tabIndex={0} aria-label={t('المكونات الجديدة واحدًا واحدًا', 'New components one by one')}>
        <table className="site-table">
          <thead><tr><th scope="col">{t('المكوّن', 'Component')}</th><th scope="col">{t('الحالة', 'State')}</th><th scope="col">{t('ينقصه', 'Lacks')}</th></tr></thead>
          <tbody>
            {data.entries.map(one => {
              const [ar, en, tone] = classes[one.class];
              return (
                <tr key={one.id}>
                  <th scope="row">{one.pages[0] ? <a href={`${one.pages[0]}.html`}>{one[language]}</a> : one[language]}<br /><bdi className="lz-muted lz-small lz-ltr">{one.id}</bdi></th>
                  <td><Badge tone={tone}>{t(ar, en)}</Badge></td>
                  <td>{one.class === 'missing' ? '–' : [...one.lacks.map(id => nameOf.get(id)), ...one.gaps.map(gap => t(gap.ar, gap.text))].join(t('، ', ', ')) || '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </section>
  );
}
