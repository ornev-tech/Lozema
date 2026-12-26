/** @jsxImportSource react */
/* How complete the library is: the eighteen measures, and every entry with what it still lacks. */
import { formatNumber, type Language } from '@lozema/core';
import { Badge, Field, LozemaProvider, PageHeader, ProgressBar, SegmentedControl, Select, TextInput } from '@lozema/react';
import { useState } from 'react';
import { Additions } from './Additions';
import { classes } from './classes';
import type { EntryState, Measure, NotApplicable, Unseen } from './measure.mjs';

export interface CoverageData {
  /** The commit that was measured, and the numbers of the audit at the start. */
  start: { commit: string; values: Record<string, [done: number, of: number] | null> };
  measures: Measure[];
  entries: EntryState[];
  /** Left out of the measure of the framework, each with its reason. */
  notApplicable: NotApplicable[];
  /** The second inventory, measured apart. */
  additions: { measures: Measure[]; entries: EntryState[] };
  unseen: (Unseen & { why: [ar: string, en: string] | null })[];
}

const categories: Record<string, string> = { Foundations: 'الأساسات', 'Shell and navigation': 'إطار التطبيق والتنقل', 'Buttons and actions': 'الأزرار والإجراءات', Inputs: 'حقول الإدخال', Selection: 'الاختيار', 'Date and time': 'التاريخ والوقت', Forms: 'النماذج', 'Data grid': 'جدول البيانات', 'Lists and records': 'القوائم والسجلات', 'Feedback and status': 'التنبيه والحالة', Overlays: 'النوافذ والطبقات', 'Charts and figures': 'الرسوم والأرقام', 'Admin patterns': 'أنماط صفحات الإدارة' };
const severities: Record<string, [ar: string, en: string]> = { high: ['مهم', 'High'], medium: ['متوسط', 'Medium'], low: ['بسيط', 'Low'], owner: ['قرار المالك', 'Owner'] };

export function Dashboard({ data, language }: { data: CoverageData; language: Language }) {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const number = (value: number) => <bdi className="lz-num">{formatNumber(value, { language, digits: 'latn' })}</bdi>;
  const [words, setWords] = useState('');
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const [lack, setLack] = useState('');
  const [show, setShow] = useState<'open' | 'all'>('open');
  const nameOf = new Map(data.measures.map(one => [one.id, one[language]]));
  const isWanted = (one: EntryState) => (!words || `${one.id} ${one.ar} ${one.en}`.toLowerCase().includes(words.trim().toLowerCase())) && (!category || one.category === category) && (!kind || one.class === kind) && (!lack || one.lacks.includes(lack)) && (show === 'all' || one.lacks.length > 0);
  const found = data.entries.filter(isWanted);
  const everything = t('الكل', 'All');
  return (
    <LozemaProvider language={language}>
      <PageHeader title={t('اكتمال المكتبة', 'How complete the library is')} summary={t('ثمانية عشر مقياسًا مستقلًا تُحسب من الموقع نفسه مع كل بناء. لا توجد نسبة إجمالية، لأن رقمًا واحدًا يخفي ما ينقص.', 'Eighteen separate measures, counted from the site itself at every build. There is no overall percentage, because one number would hide what is missing.')} crumbs={[{ text: t('كل المكونات', 'All components'), href: 'index.html' }]} />
      <section className="lib-part" aria-labelledby="measures">
        <h2 id="measures">{t('المقاييس', 'The measures')}</h2>
        <ul className="cov-measures">
          {data.measures.map(one => {
            const start = data.start.values[one.id];
            return (
              <li key={one.id} className="lz-card">
                <ProgressBar label={one[language]} value={one.done} max={Math.max(1, one.of)} />
                <p>{t('الآن', 'Now')} <strong>{number(one.done)} {t('من', 'of')} {number(one.of)}</strong></p>
                <p className="lz-muted lz-small">{t('عند بداية العمل', 'At the start')}: {start ? <>{number(start[0])} {t('من', 'of')} {number(start[1])}</> : t('لم يُقَس', 'not measured')}. {t('الهدف', 'Target')}: {number(one.target)}.</p>
                <p className="lz-small">{one.how[language]}</p>
                {one.id === 'framework' && data.notApplicable.length ? (
                  <p className="lz-small">
                    <a href="#not-applicable">{t('لا ينطبق على', 'Does not apply to')} {number(data.notApplicable.length)} {t('من', 'of the')} {number(data.entries.length)}</a>.{' '}
                    {t('كان هذا المقياس يُحسب من كل العناصر، ثم خرج منه ما لا يقابله شيء في إطار الإدارة. وحُسبت البداية بالطريقة نفسها.', 'This measure was counted of all entries before. Those without a counterpart in the administration framework then left it, and the start is counted in the same way.')}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
      <Additions data={data.additions} language={language} />
      {data.notApplicable.length ? (
        <section className="lib-part" aria-labelledby="not-applicable">
          <h2 id="not-applicable">{t('عناصر لا يقابلها شيء في إطار الإدارة', 'Entries without a counterpart in the administration framework')}</h2>
          <p className="lz-muted">{t('خارج مقياس التكامل مع إطار الإدارة وحده، ومحسوبة في كل المقاييس الأخرى. تُستخدم داخل صفحات الإطار كما في مثال React.', 'They stand outside the measure of framework integration only, and count in all others. Inside pages of the framework they are used as in the React example.')}</p>
          <ul className="site-list">
            {data.notApplicable.map(one => <li key={one.id}>{one.page ? <a href={`${one.page}.html`}>{one[language]}</a> : one[language]} <bdi className="lz-muted lz-small lz-ltr">{one.id}</bdi>: {t(...one.why)}</li>)}
          </ul>
        </section>
      ) : null}
      {data.unseen.length ? (
        <section className="lib-part" aria-labelledby="unseen">
          <h2 id="unseen">{t('أشكال بلا مثال', 'Variants without an example')}</h2>
          <p className="lz-muted">{t('كلها محسوبة في مقياس الأشكال على أنها غير معروضة.', 'All of them count as not shown in the measure of variants.')}</p>
          <ul className="site-list">
            {data.unseen.map(one => (
              <li key={`${one.page} ${one.property}`}>
                <a href={`${one.page}.html#prop-${one.property}`}><bdi className="lz-ltr">{one.page}.{one.property}</bdi></a> <bdi className="lz-ltr lz-num">{one.values.join(', ')}</bdi>: {one.why ? t(...one.why) : t('لا سبب مكتوب بعد.', 'No reason is written yet.')}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="lib-part" aria-labelledby="entries">
        <h2 id="entries">{t('العناصر واحدًا واحدًا', 'Entry by entry')}</h2>
        <div className="cov-filters">
          <Field label={t('بحث', 'Search')}><TextInput value={words} onChange={setWords} /></Field>
          <Field label={t('المجموعة', 'Category')}><Select value={category} onChange={value => setCategory(value ?? '')} items={[{ value: '', text: everything }, ...[...new Set(data.entries.map(one => one.category))].map(one => ({ value: one, text: t(categories[one] ?? one, one) }))]} /></Field>
          <Field label={t('الحالة', 'State')}><Select value={kind} onChange={value => setKind(value ?? '')} items={[{ value: '', text: everything }, ...Object.entries(classes).map(([value, [ar, en]]) => ({ value, text: t(ar, en) }))]} /></Field>
          <Field label={t('ينقصه', 'Lacks')}><Select value={lack} onChange={value => setLack(value ?? '')} items={[{ value: '', text: everything }, ...data.measures.filter(one => data.entries.some(entry => entry.lacks.includes(one.id))).map(one => ({ value: one.id, text: one[language] }))]} /></Field>
          <SegmentedControl label={t('ما يُعرض', 'What is shown')} value={show} onChange={value => setShow(value as typeof show)} items={[{ value: 'open', text: t('غير المكتمل', 'Not complete') }, { value: 'all', text: everything }]} />
        </div>
        <output>{number(found.length)} {t('من', 'of')} {number(data.entries.length)}</output>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
        <section className="lib-scroll" tabIndex={0} aria-label={t('العناصر', 'Entries')}>
          <table className="site-table">
            <thead><tr><th scope="col">{t('العنصر', 'Entry')}</th><th scope="col">{t('الحالة', 'State')}</th><th scope="col">{t('ينقصه في المكتبة', 'Lacks in the library')}</th><th scope="col">{t('ينقصه في الشيفرة', 'Lacks in the code')}</th></tr></thead>
            <tbody>
              {found.map(one => {
                const [ar, en, tone] = classes[one.class];
                return (
                  <tr key={one.id}>
                    <th scope="row">{one.pages[0] ? <a href={`${one.pages[0]}.html`}>{one[language]}</a> : one[language]}<br /><bdi className="lz-muted lz-small lz-ltr">{one.id}</bdi></th>
                    <td><Badge tone={tone}>{t(ar, en)}</Badge></td>
                    <td>{one.lacks.map(id => nameOf.get(id)).join(t('، ', ', ')) || '–'}</td>
                    <td>{one.gaps.length + one.wanted.length ? <ul>{one.gaps.map(gap => <li key={gap.text}><strong>{t(...(severities[gap.severity] ?? ['', '']))}</strong> {t(gap.ar, gap.text)}</li>)}{one.wanted.map(more => <li key={more.en}><strong>{t('إضافة', 'To add')}</strong> {t(more.ar, more.en)}</li>)}</ul> : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </section>
    </LozemaProvider>
  );
}
