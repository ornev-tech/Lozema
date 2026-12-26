/** @jsxImportSource react */
import { Icon } from '@lozema/react';
import { Fragment } from 'react';
import type { PartData } from './page-data';

type Say = (ar: string, en: string) => string;

/** Between back quotes stand names from the code. That of another component leads to its page. */
export const withNames = (text: string, { name, linked }: Pick<PartData, 'name' | 'linked'>) => text.split('`').map((piece, at) => {
  if (at % 2 === 0 || piece === name) return piece;
  return linked.includes(piece) ? <a key={at} className="lz-ltr" href={`${piece}.html`}>{piece}</a> : <code key={at} className="lz-ltr">{piece}</code>;
});

export function WhenToUse({ data, t }: { data: PartData; t: Say }) {
  return (
    <dl className="site-usage">
      <div><dt><Icon name="check" /> {t('استخدمه', 'Use it')}</dt><dd>{withNames(data.usage.when, data)}</dd></div>
      <div><dt><Icon name="x" /> {t('لا تستخدمه', 'Do not use it')}</dt><dd>{withNames(data.usage.not, data)}</dd></div>
    </dl>
  );
}

/* The arrow that goes on is the left one in Arabic. */
const signs = { ar: { next: '←', prev: '→' }, en: { next: '→', prev: '←' } };
const signOf = (key: string, language: 'ar' | 'en') => ({ ...signs[language], up: '↑', down: '↓' } as Record<string, string>)[key] ?? key;

/** The keys of a component. An arrow is shown as it stands on the keyboard of the reader. */
export function Keys({ data: { usage: { keys } }, language, t }: { data: PartData; language: 'ar' | 'en'; t: Say }) {
  if (!keys.length) return <p>{t('لا يتلقى مفاتيح: هو للعرض فقط.', 'It takes no keys: it only shows something.')}</p>;
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard
    <section className="lib-scroll" tabIndex={0} aria-label={t('المفاتيح', 'Keys')}>
      <table className="site-table site-keys">
        <thead><tr><th scope="col">{t('المفتاح', 'Key')}</th><th scope="col">{t('ما يفعله', 'What it does')}</th></tr></thead>
        <tbody>
          {keys.map(({ keys: pressed, words }) => (
            <tr key={pressed + words}>
              <th scope="row">
                {pressed.split(' ').map((one, at) => (
                  <Fragment key={one}>
                    {at ? ' ' : null}
                    <bdi className="lz-ltr">{one.length > 1 ? one.split('+').map((key, place) => <Fragment key={key}>{place ? '+' : null}<kbd>{signOf(key, language)}</kbd></Fragment>) : <kbd>{one}</kbd>}</bdi>
                  </Fragment>
                ))}
              </th>
              <td>{words}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
