import { highContrast, themes } from '@lozema/core';
import { sizeOf, sizes, sizeValue, variantsOf, type Size, type Variant } from './sizes';

/** What a person has made: a copy of a theme under a name of its own, with other values. */
export interface Draft {
  /** Tells drafts of the same name apart, only in this browser. */
  key: string;
  /** For people. */
  title: string;
  /** In the code, as data-lz-theme. */
  id: string;
  base: string;
  /** Token without `--lozema-`, and its value. A token with several values says which one: `body-line@ar`, `control-height@compact`. */
  changes: Readonly<Record<string, string>>;
}

/** The values of these four never change without the owner of Lozema: tests/tokens/locked-blue-tokens.json. */
export const lockedThemes: readonly string[] = ['azure-accessible', 'azure-classic', 'azure-dark', highContrast];
export const bases: readonly string[] = [...themes.map(theme => theme.id), highContrast];
const taken: readonly string[] = [...bases, 'device'];

/** The name becomes a part of the style sheet, and it must not be the name of a Lozema theme. */
export const nameProblem = (id: string): 'form' | 'taken' | null => {
  if (id.length > 40 || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) return 'form';
  return taken.includes(id) ? 'taken' : null;
};

/** The color as #rrggbb or rgba(), or null when it is none. Names of other tokens are refused, because they could point at each other. */
export const colorOf = (text: string): string | null => {
  if (!CSS.supports('color', text) || /var\(|current|inherit|initial|unset|revert/i.test(text)) return null;
  const pen = document.createElement('canvas').getContext('2d')!;
  pen.fillStyle = text;
  /* Colors outside of sRGB keep their own form, which the contrast check does not read. */
  return /^(#|rgba)/.test(pen.fillStyle) ? pen.fillStyle : null;
};

export const keyOf = (name: string, variant?: Variant): string => (variant ? `${name}@${variant}` : name);
export const partsOf = (key: string): [name: string, variant: Variant | undefined] => key.split('@') as [string, Variant | undefined];

/** The value as it may stand in the file, or null. `colors` are the names of the color tokens. */
export const valueOf = (key: string, text: string, colors: ReadonlySet<string>): string | null => {
  const [name, variant] = partsOf(key);
  const size = sizeOf.get(name);
  if (!size) return variant === undefined && colors.has(name) ? colorOf(text) : null;
  const variants = variantsOf(size);
  return (variants.length ? variant !== undefined && variants.includes(variant) : variant === undefined) ? sizeValue(size, text) : null;
};

const styleRules = () => [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).filter(rule => rule instanceof CSSStyleRule);
const selectorsOf = (rule: CSSStyleRule) => rule.selectorText.split(',').map(part => part.trim().replaceAll("'", '"'));
/** The style rules of a theme as the page has loaded them, so that a copy is always a copy of what Lozema ships. */
const rulesOf = (base: string): { selector: string; body: string; names: string[] }[] => {
  const own = `[data-lz-theme="${base}"]`;
  return styleRules().flatMap(rule => {
    const selector = selectorsOf(rule).find(part => part.startsWith(own));
    return selector && /^(:lang\(\w+\))?$/.test(selector.slice(own.length)) ? [{ selector: selector.slice(own.length), body: rule.style.cssText, names: [...rule.style] }] : [];
  });
};

/** Every rule of the page, with the condition it stands under. */
const rulesUnder = (list: Iterable<CSSRule>, under = ''): { rule: CSSStyleRule; under: string }[] => [...list].flatMap(rule =>
  rule instanceof CSSStyleRule ? [{ rule, under }] : rule instanceof CSSMediaRule ? rulesUnder(rule.cssRules, rule.conditionText) : []);

/** What each token is written as in a theme: a value, or the name of another token. A token with several values stands there once for each: `body-line@ar`. */
export const writtenIn = (base: string): Map<string, string> => {
  const found = new Map<string, string>();
  const rules = [...document.styleSheets].flatMap(sheet => rulesUnder(sheet.cssRules)).filter(({ under }) => under === '');
  const read = (where: string, keysOf: (name: string) => readonly string[]) => {
    for (const { rule } of rules) if (selectorsOf(rule).includes(where)) for (const name of rule.style) {
      if (name.startsWith('--lozema-')) for (const key of keysOf(name.slice('--lozema-'.length))) found.set(key, rule.style.getPropertyValue(name).trim());
    }
  };
  const every = (name: string) => {
    const size = sizeOf.get(name);
    return size?.per ? variantsOf(size).map(variant => keyOf(name, variant)) : [name];
  };
  const only = (variant: Variant) => (name: string) => { const size = sizeOf.get(name); return size && variantsOf(size).includes(variant) ? [keyOf(name, variant)] : []; };
  read(':root', every);
  read('[data-lz-theme]', every);
  read(':lang(en)', only('en'));
  read(':lang(ar)', only('ar'));
  read(':root:lang(ar)', only('ar'));
  for (const density of ['regular', 'compact', 'touch'] as const) read(`[data-density="${density}"]`, only(density));
  read(`[data-lz-theme="${base}"]`, every);
  return found;
};
/** The value itself, where a token only names another one. */
export const plainValue = (key: string, written: ReadonlyMap<string, string>): string => {
  let value = written.get(key) ?? '';
  for (let step = 0; step < 8; step++) {
    const next = /^var\(--lozema-([\w-]+)\)$/.exec(value)?.[1];
    if (!next) break;
    value = written.get(next) ?? '';
  }
  return value;
};
/** The value of every size, as the editor shows it. */
export const sizesOf = (base: string): Record<string, string> => {
  const written = writtenIn(base);
  return Object.fromEntries(sizes.flatMap(size => (size.per ? variantsOf(size).map(variant => keyOf(size.name, variant)) : [size.name]).map(key => {
    const value = plainValue(key, written);
    return [key, sizeValue(size, value) ?? value];
  })));
};
/** The tokens that a value is made of. */
export const madeOf = (written: string): string[] => [...written.matchAll(/var\(--lozema-([\w-]+)/g)].map(found => found[1]!);

const known = (changes: Draft['changes']) => Object.entries(changes).toSorted(([a], [b]) => a.localeCompare(b));
const line = (name: string, value: string) => `--lozema-${name}: ${value};`;
const block = (selector: string, lines: readonly string[], within = '') => {
  if (!lines.length) return '';
  const inner = `${selector} {\n${lines.map(one => `  ${one}`).join('\n')}\n}`;
  return `${within ? `${within} {\n${inner.replaceAll(/^/gm, '  ')}\n}` : inner}\n`;
};

/** The style sheet of the new theme. It needs lozema-core.css before it and changes no theme of Lozema. `values` are those of the theme it started from. */
export const cssOf = ({ base, id, changes }: Pick<Draft, 'base' | 'id' | 'changes'>, values: Readonly<Record<string, string>>): string => {
  const me = `[data-lz-theme="${id}"]`;
  const all = known(changes).map(([key, value]) => ({ key, value, name: partsOf(key)[0], variant: partsOf(key)[1], size: sizeOf.get(partsOf(key)[0]) }));
  const changed = new Set(all.map(({ name }) => `--lozema-${name}`));
  const isPlain = (size: Size | undefined) => !size || (!size.per && !size.wide && size.kind !== 'time');
  const lines = (body: string) => body.split(/;\s*(?=--|color-scheme)/).map(one => `${one.replace(/;$/, '')};`).filter(one => !changed.has(one.split(':')[0]!));
  const rules = rulesOf(base);
  const pick = (fits: (one: (typeof all)[number]) => boolean) => all.filter(fits).map(({ name, value }) => line(name, value));
  /* Each density is written whole for the tokens that changed: the plain rule would otherwise hide the values of the others. */
  const dense = sizes.filter(size => size.per === 'density' && variantsOf(size).some(variant => keyOf(size.name, variant) in changes));
  const inDensity = (variant: Variant) => dense.map(size => line(size.name, changes[keyOf(size.name, variant)] ?? values[keyOf(size.name, variant)] ?? ''));
  return [
    ...rules.map(({ selector, body }, i) => block(`${me}${selector}`, i ? lines(body) : [...lines(body), ...pick(({ size }) => isPlain(size)), ...inDensity('regular')])),
    /* The language stands on every element below it, so the rule must reach each of them. */
    ...(['ar', 'en'] as const).map(lang => block(`${me}:lang(${lang}),\n${me} :lang(${lang})`, pick(({ variant }) => variant === lang))),
    block(`${me} [data-density="regular"]`, inDensity('regular')),
    ...(['compact', 'touch'] as const).map(density => block(`${me}[data-density="${density}"],\n${me} [data-density="${density}"]`, inDensity(density))),
    block(`${me}:not([data-density="compact"])`, inDensity('touch'), '@media (pointer: coarse)'),
    block(me, pick(({ size }) => Boolean(size?.wide)), '@media (min-width: 641px)'),
    /* Who asks for less motion keeps the values of Lozema for that. */
    block(me, pick(({ size }) => size?.kind === 'time'), '@media (prefers-reduced-motion: no-preference)'),
  ].filter(Boolean).join('\n');
};

export const SCHEMA = 1;
/** The changes, and every color of the theme as it is shown. docs/theme-editor/theme.schema.json describes the file. */
export const jsonOf = (draft: Draft, colors: Readonly<Record<string, string>>): string =>
  `${JSON.stringify({ schema: SCHEMA, name: draft.id, title: draft.title, basedOn: draft.base, changes: Object.fromEntries(known(draft.changes)), colors }, null, 2)}\n`;

export type FileProblem = { is: 'size' | 'json' | 'schema' | 'name' | 'taken' | 'title' | 'base' | 'changes' } | { is: 'field' | 'token' | 'value'; at: string };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Reads an exported file. One wrong part refuses the whole file, and nothing in it is repaired in silence. */
export const readTheme = (text: string, colors: ReadonlySet<string>): Omit<Draft, 'key'> | FileProblem[] => {
  if (text.length > 200_000) return [{ is: 'size' }];
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return [{ is: 'json' }];
  }
  if (!isRecord(file)) return [{ is: 'json' }];
  if (file['schema'] !== SCHEMA) return [{ is: 'schema' }];
  const { name, title, basedOn, changes } = file;
  const problems: FileProblem[] = Object.keys(file).filter(field => !['schema', 'name', 'title', 'basedOn', 'changes', 'colors'].includes(field)).map(at => ({ is: 'field', at: at.slice(0, 60) }));
  const wrong = typeof name === 'string' ? nameProblem(name) : 'form';
  if (wrong) problems.push({ is: wrong === 'taken' ? 'taken' : 'name' });
  if (typeof title !== 'string' || !isTitle(title)) problems.push({ is: 'title' });
  if (typeof basedOn !== 'string' || !bases.includes(basedOn)) problems.push({ is: 'base' });
  if (!isRecord(changes)) return [...problems, { is: 'changes' }];
  const read: Record<string, string> = {};
  for (const [key, value] of Object.entries(changes)) {
    const clean = typeof value === 'string' && value.length <= 400 ? valueOf(key, value, colors) : null;
    if (clean !== null) read[key] = clean;
    else problems.push({ is: colors.has(key) || sizeOf.has(partsOf(key)[0]) ? 'value' : 'token', at: key.slice(0, 60) });
  }
  return problems.length ? problems : { id: name as string, title: title as string, base: basedOn as string, changes: read };
};
export const isTitle = (title: string): boolean => title.trim().length > 0 && title.length <= 60 && !/[\p{Cc}<>]/u.test(title);

const groups = {
  text: /^text-|^icon-|^code-/,
  surface: /^bg-|^track|^scrim|^mark-/,
  border: /^border-|^ring-|^field-/,
  action: /^action-|^accent|^button-|^check-|^switch-|^count-|^disabled-/,
  header: /^header-|^rail-|^bar-/,
  nav: /^nav-/,
  table: /^grid-|^tab-/,
  status: /^(success|danger|warning|info|neutral|toast|hover-on)-/,
  chart: /^chart-|^stat-/,
} as const;
export type ColorGroup = keyof typeof groups;

/** Colors that a theme sets and no component shows by itself: the search in the colors of the app menu needs `data-lz-header="menu"`. The page does not offer them, and a file may still carry them. */
export const unused: readonly string[] = ['bg-search-option', 'info-solid', 'header-edge', 'header-search-bg', 'header-search-border', 'header-search-edge-hover', 'header-search-key', 'header-search-text'];

/** The names of the color tokens that a theme sets, in the groups of the page. Colors without a role are not among them. */
export const colorGroups = (scope: HTMLElement, base: string): Record<ColorGroup, string[]> => {
  const style = getComputedStyle(scope);
  const defaults = styleRules().filter(rule => selectorsOf(rule).includes('[data-lz-theme]')).flatMap(rule => [...rule.style]);
  const names = [...new Set([...rulesOf(base).flatMap(rule => rule.names), ...defaults])]
    .filter(name => name.startsWith('--lozema-') && CSS.supports('color', style.getPropertyValue(name).trim()))
    .map(name => name.slice('--lozema-'.length))
    .filter(name => !unused.includes(name));
  const left = new Set(names);
  return Object.fromEntries(Object.entries(groups).map(([id, rule]) => {
    const own = [...left].filter(name => rule.test(name));
    for (const name of own) left.delete(name);
    return [id, own];
  })) as Record<ColorGroup, string[]>;
};
/** The colors that the brand never lends its hue to: what they say must stay the same in every theme. */
export const keepsItsHue = (name: string): boolean => /^(success|danger|warning|info|toast|count)-|-danger|invalid|^stat-(up|down)$/.test(name);
