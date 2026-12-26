/** @jsxImportSource react */
import type { Language } from '@lozema/core';
import { Button, Callout, CopyButton, Field, NumberInput, Select } from '@lozema/react';
import { useEffect, useRef, useState } from 'react';
import { Code } from './Code';
import { Control, DataControl } from './Control';
import { useHistory } from './history';
import { actions, hear, post, type FromFrame } from './messages';
import type { PartData, Plain } from './page-data';
import { canBeEmpty, codeWith, controlsOf, dataOf, silentOf, statesOf } from './shown';
import { themeNames } from './themes.mjs';
import { contents, densities, digitKinds, directions, NARROWEST, read, startOf, states, themeIds, WIDEST, widths, write, type Trial } from './trial';

type Words = (ar: string, en: string) => string;
type Change = (part: Partial<Trial>, what?: string) => void;

/** Gives the frame new settings without a new step in the history of the browser. */
const tell = (frame: HTMLIFrameElement | null, settings: string) => {
  const inside = frame?.contentWindow?.location;
  if (!inside || inside.href === 'about:blank' || inside.hash === settings) return;
  inside.replace(new URL(settings, inside.href));
};

/** Language, theme, width and the like: the surroundings of the component. */
function Surroundings({ data, trial, change, t }: { data: PartData; trial: Trial; change: Change; t: Words }) {
  const known = statesOf(data);
  const drawn = (ar: string, en: string) => `${t(ar, en)} (${t('محاكاة', 'simulated')})`;
  const stateNames: Record<Trial['state'], string> = { normal: t('عادية', 'Normal'), hover: drawn('المؤشر فوقه', 'Pointer over it'), focus: drawn('لوحة المفاتيح عنده', 'Keyboard focus'), pressed: drawn('أثناء الضغط', 'While pressed'), disabled: t('معطّل', 'Disabled'), busy: t('مشغول', 'Busy'), readOnly: t('للقراءة فقط', 'Read only'), error: t('فيه خطأ', 'With an error') };
  const densityNames = { regular: t('عادية', 'Regular'), compact: t('مضغوطة', 'Compact'), touch: t('للمس', 'Touch') };
  const contentNames: Record<Trial['content'], string> = { usual: t('معتاد', 'Usual'), short: t('قصير', 'Short'), long: t('طويل', 'Long'), extreme: t('طويل جدًا', 'Extreme'), arabic: t('عربي فقط', 'Arabic only'), english: t('إنجليزي فقط', 'English only'), mixed: t('عربي مع لاتيني', 'Arabic with Latin'), numbers: t('أرقام', 'Numbers'), empty: t('فارغ', 'Empty') };
  const directionNames = { auto: t('حسب اللغة', 'Of the language'), rtl: t('من اليمين إلى اليسار', 'Right to left'), ltr: t('من اليسار إلى اليمين', 'Left to right') };
  const list = <Value extends string>(label: string, value: Value, all: readonly Value[], textOf: (one: Value) => string, onChange: (value: Value) => void) => (
    <Field label={label}>
      <Select items={all.map(one => ({ value: one, text: textOf(one) }))} value={value} onChange={next => { if (next) onChange(next); }} />
    </Field>
  );
  const [isOwn, setOwn] = useState(false);
  const isKnownWidth = (widths as readonly string[]).includes(trial.width);
  const width = isOwn || !isKnownWidth ? 'own' : trial.width;
  return (
    <div className="site-controls">
      {list(t('اللغة', 'Language'), trial.language, ['ar', 'en'], one => (one === 'ar' ? 'العربية' : 'English'), language => change({ language }))}
      {list(t('الاتجاه', 'Direction'), trial.direction, directions, one => directionNames[one], direction => change({ direction }))}
      {list(t('الأرقام', 'Digits'), trial.digits, digitKinds, one => (one === 'latn' ? '123' : '١٢٣'), digits => change({ digits }))}
      {list(t('المظهر', 'Theme'), trial.theme, themeIds, one => (one === 'contrast' ? t('تباين عالٍ', 'High contrast') : t(...(themeNames as Record<string, [string, string]>)[one]!)), theme => change({ theme }))}
      {list(t('الكثافة', 'Density'), trial.density, densities, one => densityNames[one], density => change({ density }))}
      {list(t('عرض الشاشة', 'Width of the screen'), width, [...widths, 'own'], one => (one === 'full' ? t('كامل', 'Full') : one === 'own' ? t('عرض آخر', 'Another width') : `${one}px`), next => {
        setOwn(next === 'own');
        if (next !== 'own') change({ width: next });
      })}
      {width === 'own' ? <Field label={t('العرض بالبكسل', 'Width in pixels')} hint={`${NARROWEST}–${WIDEST}`}><NumberInput min={NARROWEST} max={WIDEST} step={10} value={trial.width === 'full' ? null : Number(trial.width)} onChange={(next, problem) => { if (next !== null && !problem) change({ width: String(next) }, 'width'); }} /></Field> : null}
      {data.controls ? null : list(t('الحالة', 'State'), trial.state, states.filter(one => !(one in known) || known[one as keyof typeof known]), one => stateNames[one], state => change({ state }))}
      {list(t('المحتوى', 'Content'), trial.content, contents.filter(one => one !== 'empty' || canBeEmpty(data)), one => contentNames[one], content => change({ content }))}
    </div>
  );
}

interface Told {
  id: number;
  at: string;
  name: string;
  sent: string;
}
const MOST_TOLD = 50;

/** What the component reported, the newest first, and events of the browser that can be sent to it. */
function EventLog({ data, told, onClear, onDo, trial, change, t }: { data: PartData; told: readonly Told[]; onClear: () => void; onDo: (action: (typeof actions)[number]) => void; trial: Trial; change: Change; t: Words }) {
  const names = { click: t('ضغطة', 'Click'), focus: t('دخول الحقل', 'Focus'), leave: t('خروج من الحقل', 'Leave'), Enter: 'Enter', Escape: 'Escape', ArrowDown: '↓' };
  const silent = silentOf(data);
  return (
    <details className="site-more" open={told.length > 0 || undefined}>
      <summary>{t('سجل الأحداث', 'Event log')} (<bdi className="lz-num">{told.length}</bdi>)</summary>
      <p className="lz-muted">{t('استخدم المكوّن بنفسك، أو أرسل حدثًا إلى أول عنصر فيه:', 'Use the component yourself, or send an event to its first control:')}</p>
      <div className="lib-row">
        {actions.map(action => <Button key={action} size="sm" onClick={() => onDo(action)}>{names[action]}</Button>)}
        <Button size="sm" variant="quiet" onClick={onClear} disabled={!told.length}>{t('مسح السجل', 'Clear the log')}</Button>
      </div>
      {silent.length ? (
        <p>
          {t('استمع أيضًا إلى:', 'Also listen to:')}{' '}
          {silent.map(({ name }) => {
            const isOn = trial.heard.includes(name);
            return <Button key={name} size="sm" variant={isOn ? 'default' : 'quiet'} aria-pressed={isOn} onClick={() => change({ heard: isOn ? trial.heard.filter(one => one !== name) : [...trial.heard, name] })}><code className="lz-ltr">{name}</code></Button>;
          })}
        </p>
      ) : null}
      {told.length ? <ol className="site-told" dir="ltr" aria-label={t('الأحداث', 'Events')}>{told.map(one => <li key={one.id}><code><span className="lz-muted">{one.at}</span> <b>{one.name}</b>({one.sent})</code></li>)}</ol> : <p className="lz-muted">{t('لم يحدث شيء بعد.', 'Nothing has happened yet.')}</p>}
    </details>
  );
}

export function Playground({ data, language, t }: { data: PartData; language: Language; t: Words }) {
  const start = startOf(language);
  const { now: trial, set, undo, redo } = useHistory(() => read(location.hash.slice(1), start));
  const [height, setHeight] = useState(0);
  const [told, setTold] = useState<readonly Told[]>([]);
  const [sample, setSample] = useState<Record<string, Plain>>({});
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLElement>(null);
  const [isRefused, setRefused] = useState(false);
  const words = write(trial, start);
  /* The frame gets every setting in words of its own: its start is always the Arabic one. */
  const settings = `#${write(trial, startOf('ar')) || 'usual'}`;
  const address = `stage/${data.name}.html${settings}`;
  const [first] = useState(address);

  useEffect(() => {
    /* The hash of the page is also used by its links to sections; an address without settings is left alone. */
    if (words || location.hash.includes('=')) history.replaceState(history.state, '', words ? `#${words}` : location.pathname + location.search);
    /* Before the frame has loaded, its own address says the same. */
    tell(frame.current, settings);
  }, [settings, words]);
  useEffect(() => {
    let id = 0;
    return hear<FromFrame>(() => frame.current?.contentWindow, message => {
      if (message.kind === 'given') setSample(message.data);
      else setTold(all => [{ id: ++id, at: new Date().toLocaleTimeString('en-GB'), name: message.name, sent: message.sent }, ...all].slice(0, MOST_TOLD));
    });
  }, []);

  const measure = () => {
    const body = frame.current?.contentDocument?.body;
    if (!body) return;
    /* What was chosen while the frame was loading. */
    tell(frame.current, settings);
    const observer = new ResizeObserver(() => setHeight(Math.ceil(body.getBoundingClientRect().height)));
    observer.observe(body);
  };

  const change: Change = (part, what) => set(now => ({ ...now, ...part }), what);
  const give = (name: string, value: Plain | undefined) =>
    set(now => {
      const { [name]: _, ...rest } = now.given;
      return { ...now, given: value === undefined ? rest : { ...rest, [name]: value } };
    }, `p.${name}`);
  const controls = controlsOf(data);
  const [switches, others] = [controls.filter(one => one.kind === 'boolean'), controls.filter(one => one.kind !== 'boolean')];
  const lists = dataOf(data).filter(one => one.name in sample || one.name in trial.given);
  const code = codeWith(data.play, trial);
  const { given, heard, ...around } = trial;
  const configuration = JSON.stringify({ component: data.name, version: data.version, ...around, properties: given, ...(heard.length ? { listensTo: heard } : {}) }, null, 2);
  const control = (one: (typeof controls)[number]) => <Control key={one.name} property={one} data={data} given={given} onChange={value => give(one.name, value)} t={t} />;

  /* A browser can refuse, such as Firefox in a window without the focus. A phone may not have it at all. */
  const fillScreen = async () => {
    try {
      await box.current!.requestFullscreen();
      setRefused(false);
    } catch {
      setRefused(true);
    }
  };
  return (
    <>
      <Surroundings data={data} trial={trial} change={change} t={t} />
      {controls.length ? (
        <fieldset className="site-properties">
          <legend>{t('الخصائص', 'Properties')}</legend>
          {others.length ? <div className="site-controls">{others.map(control)}</div> : null}
          {switches.length ? <div className="lib-row">{switches.map(control)}</div> : null}
        </fieldset>
      ) : null}
      {lists.length ? (
        <details className="site-more">
          <summary>{t('بيانات المثال', 'Data of the example')}</summary>
          {lists.map(({ name }) => <DataControl key={name} name={name} value={given[name] ?? sample[name]!} onChange={value => give(name, value)} t={t} />)}
        </details>
      ) : null}
      <div className="lib-row site-tools">
        <Button onClick={undo} disabled={!undo}>{t('تراجع', 'Undo')}</Button>
        <Button onClick={redo} disabled={!redo}>{t('إعادة', 'Redo')}</Button>
        <Button icon="refresh" onClick={() => set(() => start)} disabled={words === ''}>{t('إعادة الضبط', 'Reset')}</Button>
        <Button icon="panel" onClick={fillScreen}>{t('ملء الشاشة', 'Full screen')}</Button>
        <CopyButton value={new URL(words ? `#${words}` : location.pathname, location.href).href} label={t('نسخ رابط هذه التجربة', 'Copy a link to this trial')} />
        <a href={address} target="_blank" rel="noreferrer">{t('فتح وحده في نافذة جديدة', 'Open alone in a new window')}</a>
      </div>
      {isRefused ? <Callout tone="warning" announce title={t('رفض المتصفح ملء الشاشة. افتح المثال وحده في نافذة جديدة.', 'The browser refused the full screen. Open the example alone in a new window.')} /> : null}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section ref={box} className="site-frame" tabIndex={trial.width === 'full' ? undefined : 0} aria-label={t('المكوّن', 'The component')}>
        {/* oxlint-disable-next-line react/iframe-missing-sandbox -- the frame shows a page of this site, whose height this page has to read */}
        <iframe ref={frame} src={first} title={t(`تجربة ${data.title}`, `Try ${data.title}`)} width={trial.width === 'full' ? undefined : trial.width} height={Math.max(height, data.frame ? 640 : data.tall ? 420 : 0)} onLoad={measure} />
      </section>
      {trial.content === 'empty' ? <Callout title={t('القوائم في المثال فارغة الآن.', 'The lists of the example are empty now.')} /> : null}
      <EventLog data={data} told={told} onClear={() => setTold([])} onDo={action => { const inside = frame.current?.contentWindow; if (inside) post(inside, { kind: 'do', action }); }} trial={trial} change={change} t={t} />
      <details className="site-more">
        <summary>{t('الإعدادات الحالية بصيغة JSON', 'The current settings as JSON')}</summary>
        <Code code={configuration} label={t('الإعدادات', 'Settings')} copy={t('نسخ الإعدادات', 'Copy the settings')} />
      </details>
      {data.play.tag ? (
        <>
          <h3>{t('الشيفرة بهذه الخصائص', 'The code with these properties')}</h3>
          <Code code={code} label={t('شيفرة التجربة', 'Code of the trial')} copy={t('نسخ شيفرة التجربة', 'Copy the code of the trial')} />
        </>
      ) : null}
    </>
  );
}
