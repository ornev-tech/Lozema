/** @jsxImportSource react */
import type { Language } from '@lozema/core';
import { Button, Field, SegmentedControl, Select } from '@lozema/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { densities, startOf, write, type Trial } from '../library/site/trial';
import { EVERYTHING, usePages } from './pages';

type Words = (ar: string, en: string) => string;
/** A theme in a frame: one of Lozema by its name, or a draft with its style sheet. */
export interface Worn { id: string; title: string; css?: string }

/** Puts the exported file itself on the page in the frame, so that what is seen there is what the file does. */
const dress = (page: Window & typeof globalThis, { id, css }: Worn): (() => void) => {
  const html = page.document.documentElement;
  const sheet = new page.CSSStyleSheet();
  sheet.replaceSync(css ?? '');
  page.document.adoptedStyleSheets = [sheet];
  /* The page in the frame knows only the themes of Lozema, and its own menu can choose one of them. */
  const wear = () => { if (html.dataset['lzTheme'] !== id) html.dataset['lzTheme'] = id; };
  wear();
  const observer = new MutationObserver(wear);
  observer.observe(html, { attributes: true, attributeFilter: ['data-lz-theme'] });
  return () => observer.disconnect();
};

const devices = { desktop: [1280, 800], tablet: [768, 1024], phone: [390, 780] } as const;
type Device = keyof typeof devices;

function Frame({ page, trial, worn, device, name }: { page: string; trial: Trial; worn: Worn; device: Device; name: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [loads, setLoads] = useState(0);
  const settings = `#${write({ ...trial, theme: worn.css === undefined ? worn.id : trial.theme }, startOf('ar')) || 'usual'}`;
  const address = `stage/${page}.html${settings}`;
  const [first] = useState(address);
  const [width, height] = devices[device];
  useEffect(() => {
    const inside = frame.current?.contentWindow?.location;
    if (loads && inside && inside.hash !== settings) inside.replace(new URL(settings, inside.href));
  }, [settings, loads]);
  const { id, css } = worn;
  useEffect(() => {
    const inside = frame.current?.contentWindow as (Window & typeof globalThis) | null | undefined;
    return loads && inside ? dress(inside, { id, title: '', ...(css === undefined ? {} : { css }) }) : undefined;
  }, [id, css, loads]);
  /* A screen wider than its place is shown smaller, never cut. */
  useLayoutEffect(() => {
    const place = box.current!;
    const fit = () => {
      const part = Math.min(1, place.clientWidth / width);
      place.style.setProperty('--te-part', String(part));
      place.style.setProperty('--te-width', `${width}px`);
      place.style.setProperty('--te-height', `${height}px`);
    };
    fit();
    let next = 0;
    /* The place gets another height with its width. Set at once, the browser reports an error, because it is still telling about the first size. */
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(next);
      next = requestAnimationFrame(fit);
    });
    observer.observe(place);
    return () => {
      cancelAnimationFrame(next);
      observer.disconnect();
    };
  }, [width, height]);
  return (
    <figure className="te-screen">
      <figcaption>{name}</figcaption>
      <div ref={box}>
        {/* oxlint-disable-next-line react/iframe-missing-sandbox -- the frame shows a page of this site, which gets its style sheet from here */}
        <iframe ref={frame} src={first} title={name} onLoad={() => setLoads(count => count + 1)} />
      </div>
    </figure>
  );
}

/** The pages that show most of a theme at once, by the entry of the inventory that they stand for. */
const FIRST = ['LZ-ADM-01', 'LZ-ADM-02', 'LZ-ADM-03', 'LZ-ADM-05', 'LZ-NAV-01', 'LZ-GRD-01'];

/** A real page in the theme: it can be pressed, typed in, sorted and opened. */
export function Preview({ t, language, worn, others }: { t: Words; language: Language; worn: Worn; others: readonly (Worn & { value: string; group: string })[] }) {
  const pages = usePages('../pages.json');
  const [page, setPage] = useState(EVERYTHING);
  const [device, setDevice] = useState<Device>('desktop');
  const [trial, setTrial] = useState<Trial>(() => startOf(language));
  const [beside, setBeside] = useState<string | null>(null);
  const screens = useRef<HTMLDivElement>(null);
  const other = others.find(one => one.value === beside);
  const kinds = { frame: t('صفحات كاملة', 'Whole pages'), grid: t('مع جدول البيانات الرئيسي', 'With the main data grid'), part: t('مكوّن واحد', 'One component') };
  const rank = (covers: readonly string[]) => { const at = FIRST.findIndex(id => covers.includes(id)); return at < 0 ? FIRST.length : at; };
  const items = [
    { value: EVERYTHING, text: t('كل المكونات في صفحة واحدة', 'All components on one page') },
    ...[pages.filter(one => one.frame), pages.filter(one => one.framework && !one.frame), pages.filter(one => !one.frame && !one.framework)].flatMap((all, i) =>
      all.toSorted((a, b) => rank(a.covers) - rank(b.covers)).map(one => ({ value: one.name, text: one.title[language], group: [kinds.frame, kinds.grid, kinds.part][i] }))),
  ];
  const deviceNames: Record<Device, string> = { desktop: t('حاسوب', 'Desktop'), tablet: t('جهاز لوحي', 'Tablet'), phone: t('هاتف', 'Phone') };
  const densityNames = { regular: t('عادية', 'Regular'), compact: t('مضغوطة', 'Compact'), touch: t('للمس', 'Touch') };
  return (
    <>
      <div className="site-controls">
        <Field label={t('الصفحة المعروضة', 'Page to show')}><Select items={items} value={page} onChange={next => { if (next) setPage(next); }} /></Field>
        <Field label={t('قارن مع', 'Compare with')}><Select items={others.map(one => ({ value: one.value, text: one.title, group: one.group }))} placeholder={t('بلا مقارنة', 'Nothing')} value={beside} onChange={setBeside} /></Field>
        <Field label={t('الكثافة', 'Density')}><Select items={densities.map(one => ({ value: one, text: densityNames[one] }))} value={trial.density} onChange={density => { if (density) setTrial(now => ({ ...now, density })); }} /></Field>
      </div>
      <div className="te-actions">
        <SegmentedControl label={t('الجهاز', 'Device')} items={(Object.keys(devices) as Device[]).map(value => ({ value, text: deviceNames[value] }))} value={device} onChange={setDevice} />
        <SegmentedControl label={t('لغة الصفحة المعروضة', 'Language of the page')} items={[{ value: 'ar', text: 'العربية' }, { value: 'en', text: 'English' }]} value={trial.language} onChange={next => setTrial(now => ({ ...now, language: next }))} />
        <Button icon="panel" onClick={() => { void screens.current?.requestFullscreen(); }}>{t('ملء الشاشة', 'Full screen')}</Button>
      </div>
      <div ref={screens} className="te-screens" data-two={other ? '' : undefined}>
        <Frame key={`${page} own`} page={page} trial={trial} worn={worn} device={device} name={worn.title} />
        {other ? <Frame key={`${page} other`} page={page} trial={trial} worn={other} device={device} name={other.title} /> : null}
      </div>
    </>
  );
}
