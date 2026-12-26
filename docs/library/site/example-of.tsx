/** @jsxImportSource react */
/* The examples of the page. Its own script brings them, see entries.mjs. */
import type { DatePicker } from '@lozema/react';
import type { ColorInput, IconPicker, Slider } from '@lozema/react/advanced-forms';
import { useLayoutEffect, useRef } from 'react';
import type { Example, HtmlSample } from './samples';
import { useTell, watch } from './tried';

export interface Examples {
  /** From samples.tsx, scenes.tsx or a folder in groups/. */
  samples: Record<string, unknown>;
  /** From play.tsx. */
  plays?: Record<string, unknown>;
  /** The component whose properties the playground can change. */
  components?: Record<string, unknown>;
  /** The controls of the playground that few pages have, see pickerFor in shown.ts. */
  pickers?: Pickers;
}
interface Pickers {
  DatePicker?: typeof DatePicker;
  ColorInput?: typeof ColorInput;
  IconPicker?: typeof IconPicker;
  Slider?: typeof Slider;
}
const samples: Record<string, Example | HtmlSample> = {};
const plays: Record<string, Example> = {};
export const pickers: Pickers = {};

export const give = (all: Examples) => {
  Object.assign(samples, all.samples);
  Object.assign(plays, all.plays);
  Object.assign(pickers, all.pickers);
  for (const [name, component] of Object.entries(all.components ?? {})) watch(name, component);
};

/* Plain markup, and what a script makes of it. New words or values start it anew. */
const drawn = ({ html, start }: HtmlSample): Example =>
  function Drawn({ t, values }) {
    const tell = useTell();
    const place = useRef<HTMLDivElement>(null);
    const markup = html(t, values);
    const settings = JSON.stringify(values);
    useLayoutEffect(() => {
      const element = place.current!;
      element.innerHTML = markup;
      const stop = start?.(element, { t, tell, values: JSON.parse(settings) as typeof values });
      return () => {
        stop?.();
        element.replaceChildren();
      };
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- the words are in the markup, and `t` and `tell` are new functions each time
    }, [markup, settings]);
    return <div ref={place} className="site-html" />;
  };

const made = new Map<string, Example>();
/** The example with everything that the page shows. */
export const sampleOf = (name: string): Example => {
  const found = samples[name];
  if (!found) throw new Error(`There is no example of ${name}`);
  if (!made.has(name)) made.set(name, typeof found === 'function' ? found : drawn(found));
  return made.get(name)!;
};

/** The one that the playground changes: one component, not several beside each other. */
export const exampleOf = (name: string): Example => plays[name] ?? sampleOf(name);
