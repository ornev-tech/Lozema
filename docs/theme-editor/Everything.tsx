/** @jsxImportSource react */
/* The page inside the frame of the theme editor: every component of the library once, and each of them works. Whole pages have frames of their own. */
import { directionOf } from '@lozema/core';
import { LozemaProvider, Toasts } from '@lozema/react';
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { wordsFor } from '../library/site/content';
import { dates } from '../library/site/dates';
import { sampleOf } from '../library/site/example-of';
import { read, startOf, settingsNow } from '../library/site/trial';
import { usePages } from './pages';

const follow = (change: () => void) => {
  window.addEventListener('hashchange', change);
  return () => window.removeEventListener('hashchange', change);
};
/** `fetchLater` brings the examples of the large components, `sheets` are the addresses of their styles. */
export function Everything({ fetchLater, sheets }: { fetchLater: () => Promise<void>; sheets: readonly string[] }) {
  const [hasLater, setLater] = useState(false);
  useEffect(() => {
    void (async () => {
      await fetchLater();
      setLater(true);
    })();
  }, [fetchLater]);
  const address = useSyncExternalStore(follow, settingsNow);
  const { language, theme, density } = read(address, startOf('ar'));
  const drawable = usePages('../../pages.json').filter(page => !page.frame && !page.framework);
  /* The large ones stand at the end, so that nothing moves when they come. */
  const pages = [...drawable.filter(page => !page.later), ...(hasLater ? drawable.filter(page => page.later) : [])];
  useLayoutEffect(() => {
    Object.assign(document.documentElement, { lang: language, dir: directionOf(language) });
    Object.assign(document.documentElement.dataset, { lzTheme: theme, density });
  }, [language, theme, density]);
  /* Some examples take the focus when they are drawn, such as a list of errors. Here none of them may, or the editor would lose it. */
  const [drawn, setDrawn] = useState('');
  const state = `${language} ${drawable.length}`;
  useEffect(() => { const frame = requestAnimationFrame(() => setDrawn(state)); return () => cancelAnimationFrame(frame); }, [state]);
  const t = wordsFor(language, 'usual');
  return (
    <LozemaProvider key={language} language={language} dates={dates}>
      {hasLater ? sheets.map(href => <link key={href} rel="stylesheet" href={href} />) : null}
      <h1>{t('كل المكونات', 'All components')}</h1>
      <div className="te-samples" inert={drawn !== state}>
        {pages.map(({ name, title, controls }) => {
          const Example = sampleOf(name);
          return <section key={name} className="lz-card" data-sample={name}><h2>{title[language]}</h2><Example t={t} values={Object.fromEntries(controls.flatMap(one => (one.start === undefined ? [] : [[one.name, one.start]])))} /></section>;
        })}
      </div>
      <Toasts />
    </LozemaProvider>
  );
}
