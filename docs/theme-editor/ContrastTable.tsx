/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Badge, Switch } from '@lozema/react';
import { useState } from 'react';
import type { Measured } from './contrast';
import { placesInArabic } from './places';
import type { Words } from './rows';

/** Every pair of colors that components use together, with its contrast. */
export function ContrastTable({ t, language, pairs }: { t: Words; language: 'ar' | 'en'; pairs: readonly Measured[] }) {
  const [onlyWeak, setOnlyWeak] = useState(true);
  const listed = pairs.filter(pair => !onlyWeak || pair.weak);
  const number = (value: number, decimals: number) => <bdi className="lz-num">{formatNumber(value, { language }, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</bdi>;
  const place = (where: string) => (language === 'ar' ? placesInArabic[where] ?? where : where);
  return (
    <>
      <Switch label={t('الألوان صعبة القراءة فقط', 'Only pairs that are hard to read')} checked={onlyWeak} onChange={setOnlyWeak} />
      {listed.length ? (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard
        <section className="te-pairs" tabIndex={0} aria-label={t('تباين الألوان', 'Contrast of the colors')}>
          <table>
            <thead><tr><th scope="col">{t('اللون', 'Color')}</th><th scope="col">{t('على', 'On')}</th><th scope="col">{t('مكانه', 'Where')}</th><th scope="col">{t('التباين', 'Contrast')}</th><th scope="col">{t('المطلوب', 'Needed')}</th><th scope="col">{t('النتيجة', 'Result')}</th></tr></thead>
            <tbody>{listed.map(pair => (
              <tr key={`${pair.mark} ${pair.surface} ${pair.where}`}>
                <th scope="row"><code className="lz-ltr">{pair.mark}</code></th>
                <td><code className="lz-ltr">{pair.surface}</code></td>
                <td>{place(pair.where)}</td>
                {/* Rounded down, so that a pair just under the limit does not look as if it reached it. */}
                <td>{number(Math.floor(pair.ratio * 100) / 100, 2)}</td>
                <td>{number(pair.least, 1)}</td>
                <td>{!pair.weak ? <Badge tone="success">{t('سهل القراءة', 'Easy to read')}</Badge> : pair.required ? <Badge tone="danger">{t('صعب القراءة', 'Hard to read')}</Badge> : <Badge tone="neutral">{t('غير مطلوب', 'Not required')}</Badge>}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      ) : <p>{t('لا توجد ألوان صعبة القراءة.', 'No pair is hard to read.')}</p>}
    </>
  );
}
