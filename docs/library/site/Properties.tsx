/** @jsxImportSource react */
import { Badge } from '@lozema/react';
import { Fragment, type ReactNode } from 'react';
import type { PartData, Property } from './page-data';

/** `words` between back quotes are code. */
const withCode = (text: string) => text.split('`').map((piece, index) => (index % 2 ? <code key={index} className="lz-ltr">{piece}</code> : piece));

type Words = (ar: string, en: string) => string;

/** The name, and what the source says about its age. */
function Name({ one, t }: { one: Property; t: Words }) {
  return (
    <th scope="row">
      <code className="lz-ltr">{one.name}</code>
      {one.required ? <span className="lz-muted lz-small"> {t('مطلوبة', 'required')}</span> : null}
      {one.since ? <span className="lz-muted lz-small"> {t('منذ', 'since')} <bdi className="lz-num lz-ltr">{one.since}</bdi></span> : null}
      {one.deprecated ? <Badge tone="warning">{t('ستُزال', 'Deprecated')}</Badge> : null}
    </th>
  );
}

const typeOf = (one: Property) => (one.kind === 'choice' && one.values!.length < 9 ? one.values!.map(value => (typeof value === 'string' ? `'${value}'` : value)).join(' | ') : one.type);
/* `unknown` takes anything, also a promise that is waited for. */
const isAnswered = (one: Property) => one.returns !== undefined && !/^(void|unknown)$/.test(one.returns);
const Written = ({ text }: { text: string | undefined }) => (text ? <code className="lz-ltr">{text}</code> : null);

/** Every property with its type, taken from the code of the component. */
export function Properties({ data, t }: { data: PartData; t: Words }) {
  const [events, props] = [data.properties.filter(one => one.kind === 'event'), data.properties.filter(one => one.kind !== 'event')];
  const hasInitial = props.some(one => one.initial !== undefined);
  const hasExample = props.some(one => one.example);
  const table = (title: string, heads: string[], rows: ReactNode) => (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard
    <section className="lib-scroll" tabIndex={0} aria-label={title}>
      <table className="site-table">
        <caption>{title}</caption>
        <thead><tr>{heads.map(head => <th key={head} scope="col">{head}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </section>
  );
  return (
    <>
      {props.length ? table(t('الخصائص', 'Properties'), [t('الاسم', 'Name'), t('النوع', 'Type'), ...(hasInitial ? [t('بدونها', 'Without it')] : []), t('الشرح', 'What it is for'), ...(hasExample ? [t('مثال', 'Example')] : [])], props.map(one => (
        <tr key={one.name} id={`prop-${one.name}`}>
          <Name one={one} t={t} />
          <td><code className="lz-ltr">{typeOf(one)}</code></td>
          {hasInitial ? <td><Written text={one.initial} /></td> : null}
          <td>{withCode(one.words)}{one.deprecated ? ` ${one.deprecated}` : null}</td>
          {hasExample ? <td className="site-written"><Written text={one.example} /></td> : null}
        </tr>
      ))) : null}
      {events.length ? table(t('الأحداث', 'Events'), [t('الاسم', 'Name'), t('متى يعمل', 'When it runs'), t('ما يعطيه', 'What it gives'), t('مثال', 'Example'), t('خصائص مرتبطة', 'Related properties')], events.map(one => (
        <tr key={one.name} id={`prop-${one.name}`}>
          <Name one={one} t={t} />
          <td>{withCode(one.words)}{one.deprecated ? ` ${one.deprecated}` : null}</td>
          <td>{one.gives?.length ? <ul className="site-gives">{one.gives.map(given => <li key={given.name}><code className="lz-ltr">{given.name}: {given.type}</code></li>)}</ul> : t('لا شيء', 'Nothing')}{isAnswered(one) ? <p className="lz-small">{t('ويعيد', 'It returns')} <code className="lz-ltr">{one.returns}</code></p> : null}</td>
          <td className="site-written"><Written text={one.example} /></td>
          <td>{one.related?.map((name, at) => <Fragment key={name}>{at ? t('، ', ', ') : null}<a href={`#prop-${name}`} className="lz-ltr">{name}</a></Fragment>)}</td>
        </tr>
      ))) : null}
      {data.properties.length ? null : <p>{t('ليس له خصائص.', 'It has no properties.')}</p>}
      {data.html ? <p className="lz-muted">{t('ويقبل أيضًا خصائص عنصر HTML نفسه، مثل', 'It also takes the attributes of its HTML element, such as')} <code className="lz-ltr">id</code> {t('و', 'and')} <code className="lz-ltr">aria-describedby</code>.</p> : null}
    </>
  );
}
