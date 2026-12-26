/* What is chosen in the playground, and how it stands in the address: `#theme=haly-red&state=hover&p.variant=%22danger%22`.
   The page and the frame with the example read the same words, so a link shows exactly what somebody saw. */
import { isLanguage, type Language } from '@lozema/core';
import type { Given, Plain } from './page-data';
import { themeNames } from './themes.mjs';

export const themeIds = [...Object.keys(themeNames), 'contrast'];
export const densities = ['regular', 'compact', 'touch'] as const;
export const directions = ['auto', 'rtl', 'ltr'] as const;
/** The digits that numbers and dates are shown with. */
export const digitKinds = ['latn', 'arab'] as const;
export const widths = ['full', '320', '390', '768', '1024', '1280', '1440'] as const;
/** What a width of one's own can be. */
export const NARROWEST = 240;
export const WIDEST = 2560;
export const states = ['normal', 'hover', 'focus', 'pressed', 'disabled', 'busy', 'readOnly', 'error'] as const;
export const contents = ['usual', 'short', 'long', 'extreme', 'arabic', 'english', 'mixed', 'numbers', 'empty'] as const;

export interface Trial {
  language: Language;
  /** `auto` is the direction of the language. */
  direction: (typeof directions)[number];
  digits: (typeof digitKinds)[number];
  theme: string;
  density: (typeof densities)[number];
  /** `full`, or a number of pixels. */
  width: string;
  state: (typeof states)[number];
  content: (typeof contents)[number];
  given: Given;
  /** Events that the example does not use, and that are to be listened to as well. */
  heard: readonly string[];
}
export const startOf = (language: Language, theme = 'azure-accessible'): Trial => ({ language, direction: 'auto', digits: 'latn', theme, density: 'regular', width: 'full', state: 'normal', content: 'usual', given: {}, heard: [] });

const oneOf = <Value extends string>(all: readonly Value[], text: string | null, otherwise: Value): Value => all.find(one => one === text) ?? otherwise;

/** Writes only what differs from the start. */
export const write = (trial: Trial, start: Trial): string => {
  const words = new URLSearchParams();
  for (const key of ['language', 'direction', 'digits', 'theme', 'density', 'width', 'state', 'content'] as const) if (trial[key] !== start[key]) words.set(key, trial[key]);
  for (const [name, value] of Object.entries(trial.given)) words.set(`p.${name}`, JSON.stringify(value));
  if (trial.heard.length) words.set('hear', trial.heard.join(','));
  return words.toString();
};

const MOST_LETTERS = 20_000;
const widthOf = (text: string | null, otherwise: string) => {
  const pixels = Number(text);
  return text === 'full' || (Number.isInteger(pixels) && pixels >= NARROWEST && pixels <= WIDEST) ? text! : otherwise;
};

/** An address can be written by anybody: what is not known is left out, and a property is data. Which names are taken is decided in shown.ts. */
export const read = (text: string, start: Trial): Trial => {
  const words = new URLSearchParams(text);
  const given: Record<string, Plain> = {};
  for (const [key, value] of words) {
    if (!key.startsWith('p.') || value.length > MOST_LETTERS) continue;
    try {
      given[key.slice(2)] = JSON.parse(value) as Plain;
    } catch {
      /* Not ours. */
    }
  }
  const language = words.get('language');
  return {
    language: isLanguage(language) ? language : start.language,
    direction: oneOf(directions, words.get('direction'), start.direction),
    digits: oneOf(digitKinds, words.get('digits'), start.digits),
    theme: oneOf(themeIds, words.get('theme'), start.theme),
    density: oneOf(densities, words.get('density'), start.density),
    width: widthOf(words.get('width'), start.width),
    state: oneOf(states, words.get('state'), start.state),
    content: oneOf(contents, words.get('content'), start.content),
    given,
    heard: (words.get('hear') ?? '').split(',').filter(name => /^on[A-Z]\w*$/.test(name)),
  };
};

let ours = '';
/** The settings in the address of a frame. A link inside an example, such as `#order`, changes the address too, but it must not take the language and the theme away. */
export const settingsNow = (): string => {
  const text = location.hash.slice(1);
  if (text === 'usual' || text.includes('=')) ours = text;
  return ours;
};
