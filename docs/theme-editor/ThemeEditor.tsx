/** @jsxImportSource react */
import { formatNumber, themes } from '@lozema/core';
import { Badge, Button, Callout, CopyButton, Field, LozemaProvider, PageHeader, Select, Switch, Tabs, TextInput, Toasts } from '@lozema/react';
import { ColorInput } from '@lozema/react/advanced-forms';
import { Accordion } from '@lozema/react/content';
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { colorPairs, halyRedPairs } from '../../tests/tokens/color-pairs';
import { checksOf } from './checks';
import { measure, reader, type Measured } from './contrast';
import { ContrastTable } from './ContrastTable';
import { DraftBar } from './DraftBar';
import { act, currentOf, keepDrafts, keptDrafts } from './drafts';
import { paletteFrom, suggestionFor } from './palette';
import { Preview, type Worn } from './Preview';
import { ColorRow, SizeRow, type Change, type Words } from './rows';
import { sizeOf, sizes, variantsOf, type SizeGroup } from './sizes';
import { bases, colorGroups, colorOf, cssOf, isTitle, jsonOf, keyOf, lockedThemes, madeOf, nameProblem, partsOf, sizesOf, unused, valueOf, writtenIn, type ColorGroup, type Draft } from './theme';

const dates = { now: '2026-12-22T12:00:00Z', timeZone: 'Asia/Riyadh' };

const colorNames: Record<ColorGroup, [string, string]> = {
  text: ['النصوص والأيقونات', 'Text and icons'],
  surface: ['الخلفيات', 'Surfaces'],
  border: ['الحدود والتركيز', 'Borders and focus'],
  action: ['الأزرار والاختيار', 'Buttons and choices'],
  header: ['الشريط العلوي', 'Header'],
  nav: ['القائمة الجانبية', 'Side menu'],
  table: ['الجداول والتبويبات', 'Tables and tabs'],
  status: ['الحالات والرسائل', 'Status and messages'],
  chart: ['الأرقام والرسوم', 'Figures and charts'],
};
const sizeNames: Record<SizeGroup, [string, string]> = {
  type: ['الخطوط', 'Typography'],
  room: ['المسافات', 'Spacing'],
  lines: ['الحدود والارتفاع', 'Borders and elevation'],
  parts: ['أبعاد المكونات', 'Component dimensions'],
  density: ['الكثافة', 'Density'],
  motion: ['الحركة', 'Motion'],
};
type GroupId = ColorGroup | SizeGroup;

const save = (name: string, type: string, text: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

interface Look {
  groups: Record<ColorGroup, string[]>;
  shown: Record<string, string>;
  written: Record<string, string>;
  pairs: Measured[];
}
const themeName = (t: Words, id: string) => { const found = themes.find(theme => theme.id === id); return found ? t(found.name.ar, found.name.en) : t('تباين عالٍ', 'High contrast'); };
const pairsOf = (base: string) => (base === 'haly-red' ? [...colorPairs, ...halyRedPairs] : colorPairs);

/** A place on the page that wears a theme, with the changed colors of a draft over it. Nobody sees it; the colors are measured there. */
const wear = (place: HTMLElement, { base, changes }: Pick<Draft, 'base' | 'changes'>) => {
  place.dataset['lzTheme'] = base;
  place.removeAttribute('style');
  for (const [key, value] of Object.entries(changes)) if (!sizeOf.has(partsOf(key)[0])) place.style.setProperty(`--lozema-${key}`, value);
};
const lookOf = (place: HTMLElement, draft: Draft): Look => {
  wear(place, draft);
  const groups = colorGroups(place, draft.base);
  const read = reader(place);
  const names = Object.values(groups).flat();
  const look = { groups, shown: Object.fromEntries(names.map(name => [name, read.hex(name)])), written: Object.fromEntries(names.map(name => [name, colorOf(read.text(name)) ?? ''])), pairs: measure(place, pairsOf(draft.base)) };
  read.done();
  return look;
};
/** The color tokens of all themes: a file may be based on any of them. */
const allColors = (place: HTMLElement): ReadonlySet<string> => new Set([...unused, ...bases.flatMap(base => {
  wear(place, { base, changes: {} });
  return Object.values(colorGroups(place, base)).flat();
})]);

function Editor({ t, language, scope }: { t: Words; language: 'ar' | 'en'; scope: HTMLElement }) {
  const [colors] = useState(() => allColors(scope));
  const [desk, send] = useReducer(act, null, () => keptDrafts(t('مظهري', 'My theme'), ({ title, id, base, changes }) => {
    if (typeof title !== 'string' || !isTitle(title) || typeof id !== 'string' || typeof base !== 'string' || !bases.includes(base)) return null;
    const good = Object.entries(changes ?? {}).flatMap(([key, value]) => { const clean = typeof value === 'string' ? valueOf(key, value, colors) : null; return clean === null ? [] : [[key, clean]]; });
    return { title, id, base, changes: Object.fromEntries(good) as Draft['changes'] };
  }));
  const draft = currentOf(desk);
  const look = useMemo(() => lookOf(scope, draft), [draft, scope]);
  const [tab, setTab] = useState('preview');
  const [search, setSearch] = useState('');
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [noSuggestion, setNoSuggestion] = useState<string | null>(null);

  useEffect(() => keepDrafts(desk), [desk]);

  const latest = useRef(draft);
  useLayoutEffect(() => { latest.current = draft; }, [draft]);
  const put = useCallback((part: Partial<Draft>, what: string) => send({ do: 'change', to: { ...latest.current, ...part }, what, at: Date.now() }), []);
  const change: Change = useCallback((key, value) => {
    const { [key]: _, ...others } = latest.current.changes;
    put({ changes: value === null ? others : { ...others, [key]: value } }, value === null ? '' : `value ${key}`);
  }, [put]);
  const suggest = useCallback((name: string) => {
    const now = latest.current;
    wear(scope, now);
    const color = suggestionFor(name, scope, measure(scope, pairsOf(now.base)));
    setNoSuggestion(color ? null : name);
    if (color) change(name, color);
  }, [change, scope]);
  const undoAll = (keys: readonly string[]) => put({ changes: Object.fromEntries(Object.entries(draft.changes).filter(([key]) => !keys.includes(key))) }, '');

  const written = useMemo(() => writtenIn(draft.base), [draft.base]);
  const start = useMemo(() => sizesOf(draft.base), [draft.base]);
  const { follows, followers } = useMemo(() => {
    const isOffered = (name: string) => (colors.has(name) && !unused.includes(name)) || sizeOf.has(name);
    const up = new Map<string, string>();
    const down = new Map<string, string[]>();
    for (const [key, value] of written) {
      const [name] = partsOf(key);
      /* A color that no component uses by itself is not offered, so nothing is said about it. */
      for (const from of madeOf(value)) if (isOffered(name) && isOffered(from)) {
        up.set(key, from);
        if (!down.get(from)?.includes(name)) down.set(from, [...(down.get(from) ?? []), name]);
      }
    }
    return { follows: up, followers: down };
  }, [colors, written]);
  /* A size that follows another one follows its change too. */
  const sizesNow = useMemo(() => Object.fromEntries(Object.keys(start).map(key => {
    let at = key;
    for (let step = 0; step < 8 && !(at in draft.changes); step++) { const next = follows.get(at); if (!next) break; at = next; }
    return [key, draft.changes[at] ?? start[key]!];
  })), [draft.changes, follows, start]);

  const problem = nameProblem(draft.id);
  const css = useMemo(() => cssOf(problem ? { ...draft, id: 'my-theme' } : draft, start), [draft, problem, start]);
  const count = Object.keys(draft.changes).length;
  const number = (value: number) => <bdi className="lz-num">{formatNumber(value, { language })}</bdi>;
  const weak = look.pairs.filter(pair => pair.weak && pair.required);
  const checks = checksOf(draft, look.pairs, sizesNow);

  const others = useMemo((): (Worn & { value: string; group: string })[] => [
    { value: 'before', id: draft.base, title: t('قبل التعديل', 'Before the changes'), group: t('هذه المسودة', 'This draft') },
    ...desk.drafts.filter(one => one.key !== draft.key && !nameProblem(one.id)).map(one => ({ value: `draft ${one.key}`, id: one.id, title: one.title, css: cssOf(one, sizesOf(one.base)), group: t('مسودات أخرى', 'Other drafts') })),
    ...bases.filter(id => id !== draft.base).map(id => ({ value: id, id, title: themeName(t, id), group: t('مظاهر لوزيما', 'Themes of Lozema') })),
  ], [desk.drafts, draft.base, draft.key, t]);
  /* Typing stays quick while the frame is drawn anew. */
  const wornCss = useDeferredValue(css);
  const worn = useMemo((): Worn => ({ id: problem ? 'my-theme' : draft.id, title: draft.title, css: wornCss }), [draft.id, draft.title, problem, wornCss]);

  const wanted = search.trim().toLowerCase();
  const isShown = (key: string, words = '') => (!onlyChanged || key in draft.changes) && (!wanted || `${key} ${words}`.toLowerCase().includes(wanted));
  const colorRow = (name: string) => (
    <ColorRow key={`${draft.key} ${draft.base} ${name}`} t={t} name={name} shown={look.shown[name] ?? '#000000'} written={look.written[name] ?? ''} isChanged={name in draft.changes} follows={follows.get(name)} followers={(followers.get(name) ?? []).join(',')}
      weak={weak.filter(pair => pair.mark === name || pair.surface === name).map(pair => (pair.mark === name ? pair.surface : pair.mark)).join(',')} onChange={change} onSuggest={suggest} />
  );
  const rowsOf = (group: GroupId): { key: string; row: React.ReactNode }[] => {
    if (group in colorNames) return look.groups[group as ColorGroup].filter(name => isShown(name)).map(name => ({ key: name, row: colorRow(name) }));
    return sizes.filter(size => size.group === group).flatMap(size => (size.per ? variantsOf(size) : [undefined]).flatMap(variant => {
      const key = keyOf(size.name, variant);
      return isShown(key, size.words.join(' ')) ? [{ key, row: <SizeRow key={`${draft.key} ${draft.base} ${key}`} t={t} name={key} size={size} variant={variant} value={sizesNow[key]!} isChanged={key in draft.changes} follows={follows.get(key)} followers={(followers.get(size.name) ?? []).join(',')} onChange={change} /> }] : [];
    }));
  };
  const sections = (names: Partial<Record<GroupId, [string, string]>>) => (Object.entries(names) as [GroupId, [string, string]][]).map(([id, words]) => {
    const rows = rowsOf(id);
    const changed = rows.map(({ key }) => key).filter(key => key in draft.changes);
    const title = t(...words);
    return { id, title, rows, content: <>{changed.length ? <Button size="sm" icon="refresh" onClick={() => undoAll(changed)}>{t(`أعد كل ما في ${title}`, `Undo all in ${title}`)}</Button> : null}{rows.map(({ row }) => row)}</> };
  });
  const isFiltered = Boolean(wanted) || onlyChanged;
  const groupsOf = (heading: string, names: Partial<Record<GroupId, [string, string]>>) => {
    const all = sections(names);
    if (!isFiltered) return <><h2 className="te-heading">{heading}</h2><Accordion level={3} items={all} /></>;
    return all.filter(({ rows }) => rows.length).map(({ id, title, content }) => <section key={id} aria-label={title}><h3>{title}</h3>{content}</section>);
  };
  const found = isFiltered ? sections({ ...colorNames, ...sizeNames }).reduce((sum, { rows }) => sum + rows.length, 0) : 0;

  return (
    <>
      <PageHeader
        title={t('محرر المظهر', 'Theme editor')}
        summary={t('ابدأ من نسخة من مظهر، وغيّر ألوانها وخطوطها ومسافاتها، وجرّبها على صفحات حقيقية، ثم نزّل الملف.', 'Start from a copy of a theme, change its colors, type and sizes, try it on real pages, and download the file.')}
        crumbs={[{ text: t('كل المكونات', 'All components'), href: 'index.html' }]}
      />
      <DraftBar t={t} desk={desk} draft={draft} send={send} colors={colors} />
      <div className="te-page">
        <section className="te-side" aria-label={t('القيم', 'Values')}>
          <Field label={t('ابدأ من', 'Start from')} hint={lockedThemes.includes(draft.base) ? t('هذا المظهر مقفل ولا يتغير. تعمل هنا على نسخة منه.', 'This theme is locked and does not change. You work on a copy of it.') : t('مظاهر لوزيما لا تتغير. تعمل هنا على نسخة.', 'The themes of Lozema do not change. You work on a copy.')}>
            <Select value={draft.base} onChange={base => { if (base) put({ base }, ''); }} items={bases.map(id => ({ value: id, text: lockedThemes.includes(id) ? t(`${themeName(t, id)} (مقفل)`, `${themeName(t, id)} (locked)`) : themeName(t, id) }))} />
          </Field>
          <Field label={t('اسم المظهر الجديد في الشيفرة', 'Name of the new theme in the code')} error={problem === 'taken' ? t('هذا اسم مظهر من لوزيما. اختر اسمًا آخر.', 'A theme of Lozema has this name. Choose another one.') : problem ? t('اكتب حروفًا إنجليزية صغيرة وأرقامًا وشرطات، وابدأ بحرف.', 'Write small letters, digits and hyphens, and start with a letter.') : undefined}>
            <TextInput dir="ltr" value={draft.id} onChange={id => put({ id }, 'id')} />
          </Field>
          <Brand key={`${draft.key} ${look.shown['accent']}`} t={t} accent={look.shown['accent']!} onMake={brand => { wear(scope, draft); put({ changes: { ...draft.changes, ...paletteFrom(brand, Object.values(look.groups).flat(), scope, pairsOf(draft.base)) } }, ''); }} />
          <Field label={t('ابحث عن قيمة', 'Find a value')}><TextInput type="search" value={search} onChange={setSearch} /></Field>
          <Switch label={t('ما غيّرته فقط', 'Only what I changed')} checked={onlyChanged} onChange={setOnlyChanged} />
          <p>{t('قيم غيّرتها:', 'Values you changed:')} {number(count)} {count ? <Button size="sm" onClick={() => put({ changes: {} }, '')}>{t('أعد كل القيم', 'Undo all changes')}</Button> : null}</p>
          <output>{isFiltered ? <>{t('نتائج:', 'Found:')} {number(found)}</> : null}{noSuggestion ? <Callout tone="warning" title={t(`لا يوجد لون واحد يكفي كل أماكن ${noSuggestion}. غيّر اللون الآخر.`, `No single color is enough for all places of ${noSuggestion}. Change the other color.`)} /> : null}</output>
          {groupsOf(t('الألوان', 'Colors'), colorNames)}{groupsOf(t('الخطوط والمقاسات والحركة', 'Type, sizes and motion'), sizeNames)}
        </section>
        <div className="te-main">
          <output className="te-result">
            {weak.length
              ? <Callout tone="warning" title={t(`ألوان صعبة القراءة: ${weak.length}`, `Pairs that are hard to read: ${weak.length}`)}>{t('التفاصيل في تبويب التباين.', 'See the Contrast tab for details.')}</Callout>
              : <Callout tone="success" title={t('كل الألوان سهلة القراءة.', 'All colors are easy to read.')} />}
          </output>
          <Tabs
            label={t('أجزاء المحرر', 'Parts of the editor')}
            selected={tab}
            onSelect={setTab}
            items={[
              { id: 'preview', label: t('المعاينة', 'Preview'), content: <Preview t={t} language={language} worn={worn} others={others} /> },
              { id: 'contrast', label: t('التباين', 'Contrast'), content: <ContrastTable t={t} language={language} pairs={look.pairs} /> },
              { id: 'checks', label: t('الفحص', 'Checks'), content: (
                <ul className="te-checks">{checks.map(({ id, is, words }) => <li key={id} data-check={id}>{is === 'good' ? <Badge tone="success">{t('سليم', 'Good')}</Badge> : is === 'weak' ? <Badge tone="warning">{t('راجعه', 'Look at it')}</Badge> : <Badge tone="danger">{t('خطأ', 'Wrong')}</Badge>} {t(...words)}</li>)}</ul>
              ) },
              { id: 'export', label: t('التصدير', 'Export'), content: problem ? <Callout tone="danger" title={t('صحّح اسم المظهر أولًا.', 'Correct the name of the theme first.')} /> : (
                <>
                  <p>{t('أضف الملف بعد', 'Load the file after')} <code className="lz-ltr">lozema-core.css</code>{t('، واكتب ', ', and write ')}<code className="lz-ltr">{`data-lz-theme="${draft.id}"`}</code>{t(' على عنصر html.', ' on the html element.')}</p>
                  <p className="lz-muted">{t('المحرر لا ينشر المظهر في التطبيق. الملف لك، ويبقى التطبيق كما هو.', 'The editor does not publish the theme to the application. The file is yours, and the application stays as it is.')}</p>
                  <div className="te-actions">
                    <Button variant="main" onClick={() => save(`${draft.id}.css`, 'text/css', css)}>{t('نزّل CSS', 'Download CSS')}</Button>
                    <Button onClick={() => save(`${draft.id}.json`, 'application/json', jsonOf(draft, look.written))}>{t('نزّل JSON', 'Download JSON')}</Button>
                    <CopyButton value={css} label={t('نسخ CSS', 'Copy the CSS')} />
                  </div>
                  {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
                  <section className="site-code" dir="ltr" tabIndex={0} aria-label="CSS"><pre><code>{css}</code></pre></section>
                </>
              ) },
            ]}
          />
        </div>
      </div>
    </>
  );
}

/** One color for the brand, and the whole palette after it. */
function Brand({ t, accent, onMake }: { t: Words; accent: string; onMake: (brand: string) => void }) {
  const [brand, setBrand] = useState<string | null>(accent);
  const [isValid, setValid] = useState(true);
  return (
    <div className="te-brand">
      <Field label={t('لون العلامة', 'Brand color')} hint={t('يغيّر كل درجات اللون معًا، ويترك ألوان الحالات كما هي.', 'Changes all shades together, and leaves the colors of the states as they are.')}>
        <ColorInput value={brand} onChange={(next, valid) => { setBrand(next); setValid(valid); }} />
      </Field>
      <Button disabled={!brand || !isValid} onClick={() => { const color = brand && colorOf(brand); if (color) onMake(color); }}>{t('ولّد الألوان منه', 'Make the palette')}</Button>
    </div>
  );
}

const inArabic: Words = ar => ar;
const inEnglish: Words = (_, en) => en;
export function ThemeEditor({ language }: { language: 'ar' | 'en' }) {
  const [scope, setScope] = useState<HTMLElement | null>(null);
  return (
    <LozemaProvider language={language} dates={dates}>
      {scope ? <Editor t={language === 'ar' ? inArabic : inEnglish} language={language} scope={scope} /> : null}
      <div ref={setScope} className="te-scope" hidden />
      <Toasts />
    </LozemaProvider>
  );
}
