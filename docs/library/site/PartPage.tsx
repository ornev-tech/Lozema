/** @jsxImportSource react */
/* The page of one part. Which sections it has, and in which order, says sections.mjs. */
import { Badge, Icon, LozemaProvider, PageHeader, Toasts } from '@lozema/react';
import { InPageNav } from '@lozema/react/content';
import { useEffect, type ReactNode } from 'react';
import { Code } from './Code';
import { dates } from './dates';
import { exampleOf, sampleOf } from './example-of';
import { Looks } from './Looks';
import type { Codes, PartData } from './page-data';
import { Playground } from './Playground';
import { Properties } from './Properties';
import { SceneList } from './SceneList';
import { sectionNames, sectionsOf, type Section } from './sections.mjs';
import { valuesOf } from './shown';
import { themeNames } from './themes.mjs';
import { Tokens } from './Tokens';
import { Keys, WhenToUse, withNames } from './Usage';

interface Common {
  data: PartData;
  language: 'ar' | 'en';
  t: (ar: string, en: string) => string;
}
type Body = (props: Common) => ReactNode;

function List({ all, data }: { all: string[]; data: PartData }) {
  return <ul className="site-list">{all.map(one => <li key={one}>{withNames(one, data)}</li>)}</ul>;
}
function Pairs({ all, data }: { all: { term: ReactNode; words: string }[]; data: PartData }) {
  return <dl className="site-pairs">{all.map(({ term, words }) => <div key={words}><dt>{term}</dt><dd>{withNames(words, data)}</dd></div>)}</dl>;
}
function Links({ all }: { all: { name: string; title: string }[] }) {
  return <ul className="site-near">{all.map(one => <li key={one.name}><a href={`${one.name}.html`}>{one.title}</a></li>)}</ul>;
}
/** One of the texts of usage.mjs as a paragraph. */
const text = (which: 'reader' | 'arabic' | 'responsive' | 'performance'): Body => ({ data }) => <p>{withNames(data.usage[which], data)}</p>;
const code = (kind: keyof Codes): Body => ({ data, t }) => <Code code={data.codes[kind]!} label={t(...sectionNames[kind === 'react' ? 'code' : kind])} copy={t('نسخ الشيفرة', 'Copy the code')} />;
const ReactCode = code('react');

const bodies: Record<Section, Body> = {
  live: ({ data, language, t }) => {
    if (data.frame || data.framework) {
      // oxlint-disable-next-line react/iframe-missing-sandbox -- the frame shows a page of this site
      return <iframe className="site-live-frame" src={`stage/${data.name}.html#language=${language}`} title={t(`مثال ${data.title}`, `Example of ${data.title}`)} />;
    }
    const Drawn = sampleOf(data.name);
    return <div className="site-live"><Drawn t={t} values={valuesOf(data, {})} /></div>;
  },
  usage: ({ data, t }) => <WhenToUse data={data} t={t} />,
  anatomy: ({ data }) => <Pairs data={data} all={data.usage.anatomy.map(one => ({ term: one.isCode ? <code>{one.name}</code> : one.name, words: one.words }))} />,
  looks: ({ data, language, t }) => (
    <>
      {data.looks.length ? <Looks data={data} example={exampleOf(data.name)} language={language} /> : null}
      {data.scenes.length ? <SceneList data={data} language={language} t={t} /> : null}
    </>
  ),
  try: Playground,
  /* When the playground starts with this very example, its code stands there already. */
  code: props => (props.data.play.tag && props.data.play.code === props.data.codes.react ? <p>{props.t('شيفرة هذا المثال مع التجربة أعلاه، وتتغير مع اختياراتك.', 'The code of this example stands with the trial above and follows what you choose.')}</p> : <ReactCode {...props} />),
  html: code('html'),
  css: code('css'),
  serenity: code('serenity'),
  csharp: code('csharp'),
  inUse: ({ data, t }) => (
    <>
      <p>{t('صفحات تعمل بهذا المكوّن، وشيفرتها كاملة.', 'Pages that work with this component, with their whole code.')}</p>
      <ul className="site-list">{data.inUse.slice(0, 6).map(({ file, href }) => <li key={file}><a href={href} className="lz-ltr">{file}</a></li>)}</ul>
      {data.inUse.length > 6 ? <p className="lz-muted">{t('ملفات أخرى:', 'More files:')} <bdi className="lz-num">{data.inUse.length - 6}</bdi></p> : null}
    </>
  ),
  properties: Properties,
  methods: ({ data }) => <Pairs data={data} all={data.usage.methods.map(one => ({ term: <code className="lz-ltr">{one.name}{one.type}</code>, words: one.words }))} />,
  keys: Keys,
  reader: text('reader'),
  arabic: text('arabic'),
  responsive: text('responsive'),
  performance: text('performance'),
  rightWrong: ({ data, data: { usage: { right, wrong } }, t }) => (
    <div className="site-usage">
      {right.length ? <div><h3><Icon name="check" /> {t('صحيح', 'Right')}</h3><List all={right} data={data} /></div> : null}
      {wrong.length ? <div><h3><Icon name="x" /> {t('خطأ', 'Wrong')}</h3><List all={wrong} data={data} /></div> : null}
    </div>
  ),
  permissions: ({ data }) => <p>{withNames(data.permissions, data)}</p>,
  tokens: Tokens,
  uses: ({ data }) => <Links all={data.uses} />,
  near: ({ data }) => <Links all={data.usage.near} />,
  themes: ({ data, t }) => {
    const Drawn = sampleOf(data.name);
    return (
      <>
        <p className="lz-muted">{t('صور من المثال للمقارنة. جرّب المثال نفسه في الأعلى.', 'Copies of the example to compare. Try the example itself above.')}</p>
        <div className="site-themes">
          {[...Object.entries(themeNames), ['contrast', ['تباين عالٍ', 'High contrast']] as const].map(([id, [ar, en]]) => (
            <figure key={id}>
              <figcaption>{t(ar, en)}</figcaption>
              <div className="lz-scope" data-lz-theme={id} inert><Drawn t={t} values={valuesOf(data, {})} /></div>
            </figure>
          ))}
        </div>
      </>
    );
  },
  tests: ({ data, t }) => {
    const count = data.tests.reduce((sum, { names }) => sum + names.length, 0);
    return (
      <>
        <p className="lz-muted">{t(`يعمل ${count} اختبارًا لهذه المجموعة (${data.group}) مع كل تغيير، بالعربية والإنجليزية. وتُفحص أمثلتها آليًا لسهولة الوصول وتُقارن صورها.`, `${count} tests of this group (${data.group}) run with every change, in Arabic and in English. Their examples are also checked for accessibility, and their pictures are compared.`)}</p>
        {data.tests.map(({ file, href, names }) => (
          <div key={file}>
            <p><a href={href} className="lz-ltr">{file}</a></p>
            <ul lang="en" dir="ltr">{names.map(one => <li key={one}>{one}</li>)}</ul>
          </div>
        ))}
      </>
    );
  },
  limits: ({ data }) => <List all={data.usage.limits} data={data} />,
  changes: ({ data }) => <Pairs data={data} all={data.usage.changes.map(one => ({ term: one.version, words: one.words }))} />,
  omitted: ({ data }) => <Pairs data={data} all={data.usage.omitted.map(one => ({ term: one.title, words: one.words }))} />,
};

export function PartPage({ data, language }: { data: PartData; language: 'ar' | 'en' }) {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  /* The page is drawn after it was loaded, so the browser has not found the place in its address yet. The settings of the playground stand there too. */
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && !id.includes('=') && document.getElementById(id)) location.replace(`#${id}`);
  }, []);
  const sections = sectionsOf(data);
  const status = { preview: t('تجريبي', 'Preview'), stable: t('ثابت', 'Stable'), deprecated: t('سيُزال', 'Deprecated') }[data.status];

  return (
    <LozemaProvider language={language} dates={dates}>
      <PageHeader title={data.title} status={<Badge>{status} <bdi className="lz-num lz-ltr">{data.version}</bdi></Badge>} summary={data.use} crumbs={[{ text: t('مكتبة لوزيما', 'Lozema library'), href: 'index.html' }, data.area]} />
      {data.id ? <p className="lz-muted lz-small">{t('الرقم في حصر المكونات:', 'Number in the inventory:')} <span className="lz-ltr">{data.id}</span></p> : null}
      <div className="lz-tabs-beside site-page">
        <InPageNav label={t('في هذه الصفحة', 'On this page')} items={sections.map(id => ({ id, title: t(...sectionNames[id]) }))} />
        <div>
          {sections.map(id => {
            const Body = bodies[id];
            return (
              <section key={id} className="lib-part" aria-labelledby={id}>
                <h2 id={id}>{t(...sectionNames[id])}</h2>
                <Body data={data} language={language} t={t} />
              </section>
            );
          })}
        </div>
      </div>
      <Toasts />
    </LozemaProvider>
  );
}
