/** @jsxImportSource react */
/* The page inside the frame of the playground: one example and nothing else. It has a document of its own, so that the width, the theme and
   the direction are real ones, and what opens over the page stays in the frame. Everything it shows comes from its address. */
import { directionOf } from '@lozema/core';
import { LozemaProvider, Toasts } from '@lozema/react';
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { wordsFor } from './content';
import { dates } from './dates';
import { sampleOf } from './example-of';
import { force, firstControl } from './forced';
import type { PartData } from './page-data';
import type { Example } from './samples';
import { changesOf, errorText, valuesOf } from './shown';
import { hear, inWords, plainOf, post, type Action, type ToFrame } from './messages';
import { read, startOf, settingsNow } from './trial';
import { Try } from './tried';

/* Only tokens, and never an address: a value cannot load anything. */
const showTokens = (values: Readonly<Record<string, string>>) => {
  const { style } = document.documentElement;
  for (const name of [...style].filter(one => one.startsWith('--lozema-'))) style.removeProperty(name);
  for (const [name, value] of Object.entries(values)) if (/^--lozema-[a-z0-9-]+$/.test(name) && !/url|image-set|\\/i.test(value)) style.setProperty(name, value);
};

const follow = (change: () => void) => {
  window.addEventListener('hashchange', change);
  return () => window.removeEventListener('hashchange', change);
};

/** The page around the frame, if there is one. */
const around = () => (window.parent === window ? null : window.parent);

/* The data that the page around knows already. */
let last = '';
const reporter = (of: string, heard: readonly string[]) => ({
  of,
  heard,
  tell: (name: string, sent: readonly unknown[]) => {
    const page = around();
    if (page) post(page, { kind: 'event', name, sent: inWords(sent) });
  },
  given: (props: Readonly<Record<string, unknown>>) => {
    const page = around();
    const data = plainOf(props);
    const text = JSON.stringify(data);
    if (!page || text === last) return;
    last = text;
    post(page, { kind: 'given', data });
  },
});

/** Real calls and events of the browser on the first control of the example. */
const perform = (place: Element, action: Action) => {
  const control = firstControl(place);
  if (!control) return;
  if (action === 'click') control.click();
  else if (action === 'focus') control.focus();
  else if (action === 'leave') control.blur();
  else {
    control.focus();
    for (const type of ['keydown', 'keyup']) control.dispatchEvent(new KeyboardEvent(type, { key: action, bubbles: true, cancelable: true }));
  }
};

function Scene({ example: Drawn, ...rest }: { example: Example } & Parameters<Example>[0]) {
  return <Drawn {...rest} />;
}

export function Stage({ data, example: Drawn }: { data: PartData; example: Example }) {
  const address = useSyncExternalStore(follow, settingsNow);
  const { language, direction, digits, theme, density, state, content, given, heard } = read(address, startOf('ar'));
  const place = useRef<HTMLDivElement>(null);
  /* One state alone, with what a person does to reach it. */
  const scene = new URLSearchParams(address).get('scene');
  const shown = data.scenes.find(one => one.id === scene);
  /* `all` is the example at the top of the page, where the playground shows one component only. */
  const alone = shown || scene === 'all' ? sampleOf(shown?.draw ?? data.name) : null;
  useEffect(() => {
    if (!shown?.act || !place.current) return undefined;
    const stop = new AbortController();
    const steps = shown.act;
    /* Few visits play a state, so the hand that does it comes when it is asked for. */
    void import('./act').then(({ act }) => (stop.signal.aborted ? undefined : act(steps, stop.signal)));
    return () => stop.abort();
  }, [shown]);
  useLayoutEffect(() => {
    const dir = direction === 'auto' ? directionOf(language) : direction;
    Object.assign(document.documentElement, { lang: language, dir });
    /* The style sheets of the admin framework come in one file for each direction. */
    const sheet = document.querySelector<HTMLLinkElement>('link[data-framework]');
    const file = sheet?.href.replace(/framework-(rtl|ltr)\.css$/, `framework-${dir}.css`);
    if (sheet && file && sheet.href !== file) sheet.href = file;
    Object.assign(document.documentElement.dataset, { lzTheme: theme, density });
  }, [language, direction, theme, density]);
  useEffect(() => {
    if (place.current && !scene) force(place.current, state === 'hover' || state === 'focus' || state === 'pressed' ? state : null);
  });
  /* The page around the frame shows the events and the data of the example. Alone in a window there is nobody to tell.
     In a layout effect: who sees the example can send at once, and nothing is lost. */
  useLayoutEffect(() => hear<ToFrame>(around, message => {
    if (message.kind === 'tokens') showTokens(message.values);
    else if (place.current) perform(place.current, message.action);
  }), [place]);
  /* The links of an example lead nowhere, and the address of this page is taken. */
  useEffect(() => {
    const stay = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
      if (!link || event.defaultPrevented) return;
      event.preventDefault();
      document.getElementById(link.getAttribute('href')!.slice(1))?.scrollIntoView();
    };
    document.addEventListener('click', stay);
    return () => document.removeEventListener('click', stay);
  }, []);
  return (
    <LozemaProvider key={`${language} ${content}`} language={language} digits={digits} dates={dates}>
      <div ref={place} className="site-stage" data-whole={data.frame || undefined}>
        {alone ? <Scene example={alone} t={wordsFor(language, content)} values={valuesOf(data, {})} /> : <Try changes={changesOf(data, { given, state, content }, errorText(language))} events={reporter(data.controls ? 'events' : data.name, heard)}>
          <Drawn t={wordsFor(language, content)} values={valuesOf(data, given)} />
        </Try>}
      </div>
      <Toasts />
    </LozemaProvider>
  );
}
