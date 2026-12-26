import type { PartData, Plain, Property } from './page-data';
import type { Trial } from './trial';

type Data = Omit<PartData, 'looks' | 'scenes'>;
const attributeOf = (data: Data, name: string) => (name === 'children' ? data.play.tag?.children : data.play.tag?.attributes.find(one => one.name === name));

/** The states that this component knows, besides the look under the pointer. */
export const statesOf = (data: Data) => {
  const has = (name: string) => data.properties.some(one => one.name === name && one.kind === 'boolean') && !attributeOf(data, name)?.bound;
  return { disabled: has('disabled'), busy: has('busy'), readOnly: has('readOnly'), error: data.play.field || data.properties.some(one => one.name === 'error') };
};

/** The properties that the playground offers. What comes from the state of the example is left alone, or the example would stop working. */
export const controlsOf = (data: Data): Property[] =>
  data.controls ?? (data.play.tag ? data.properties.filter(one => ['boolean', 'choice', 'string', 'number', 'node'].includes(one.kind) && !['disabled', 'busy', 'readOnly', 'error', 'id', 'className'].includes(one.name) && !attributeOf(data, one.name)?.bound && !(one.name === 'defaultValue' && attributeOf(data, 'value'))) : []);

/** Lists and records that can be written as data. What the example really gives is told by the frame, see `Heard` in tried.tsx. */
export const dataOf = (data: PartData): Property[] => (data.play.tag && !data.controls ? data.properties.filter(one => one.kind === 'other' && attributeOf(data, one.name)) : []);

/** Events that the example leaves alone. */
export const silentOf = (data: PartData): Property[] => (data.play.tag && !data.controls ? data.properties.filter(one => one.kind === 'event' && one.name.startsWith('on') && !attributeOf(data, one.name)) : []);

const colorName = /^(color|background)$/i;
const isDay = (value: unknown) => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value);
/** The control that suits a property best. */
export const controlFor = (data: PartData, one: Property): 'date' | 'color' | 'icon' | Property['kind'] => {
  if (one.kind === 'choice' && /IconName|AnyIcon/.test(one.type)) return 'icon';
  if (one.kind !== 'string') return one.kind;
  if (isDay(valueInCode(data, one.name)) || (/^(min|max)$/.test(one.name) && /^(Date|MultiDate|Calendar)/.test(data.name))) return 'date';
  return colorName.test(one.name) ? 'color' : 'string';
};

/** What stands in the example: the value that a control starts with. */
export const valueInCode = (data: Data, name: string) => (data.controls ? data.controls.find(one => one.name === name)?.start : attributeOf(data, name)?.value);

/** Controls that few pages have. Such a page loads the ones that it needs, see entries.mjs. */
export type Picker = 'IconPicker' | 'DatePicker' | 'ColorInput' | 'Slider';
export const pickerFor = (data: PartData, one: Property): Picker | undefined => {
  const kind = controlFor(data, one);
  if (kind === 'number') return typeof valueInCode(data, one.name) === 'number' ? 'Slider' : undefined;
  return ({ icon: 'IconPicker', date: 'DatePicker', color: 'ColorInput' } as const)[kind as string];
};

/** Lists that the example gives. "Empty" takes them away. */
const emptied = (data: PartData) => Object.fromEntries(data.properties.filter(one => one.type.endsWith('[]') && attributeOf(data, one.name)).map(one => [one.name, []]));
export const canBeEmpty = (data: PartData) => Object.keys(emptied(data)).length > 0;

/** An address can be made up by anybody, so a value of another type than the property is left out. */
const fits = ({ kind, values }: Property, value: Plain) => {
  if (kind === 'boolean' || kind === 'string' || kind === 'number') return typeof value === kind;
  if (kind === 'choice') return values!.includes(value as string | number);
  if (kind === 'node') return typeof value === 'string' || typeof value === 'number';
  return kind === 'other' && typeof value === 'object' && value !== null;
};
/** Only names that the playground offers. Another one, such as `dangerouslySetInnerHTML`, is left out as well. */
const allowed = (data: PartData, given: Trial['given']): Record<string, unknown> => {
  const known = new Map([...controlsOf(data), ...dataOf(data)].map(one => [one.name, one]));
  return Object.fromEntries(Object.entries(given).filter(([name, value]) => known.has(name) && fits(known.get(name)!, value)));
};

/** What an example with controls of its own receives. */
export const valuesOf = (data: PartData, given: Trial['given']) => ({ ...Object.fromEntries((data.controls ?? []).map(one => [one.name, one.start!])), ...allowed(data, given) }) as Record<string, string | number | boolean>;

/** What a trial changes in the example. */
export const changesOf = (data: PartData, { given, state, content }: Pick<Trial, 'given' | 'state' | 'content'>, error: string) => {
  if (data.controls) return {};
  const own: Record<string, unknown> = { ...allowed(data, given), ...(content === 'empty' ? emptied(data) : {}), ...(state === 'disabled' || state === 'busy' || state === 'readOnly' ? { [state]: true } : {}) };
  if (state !== 'error') return { [data.name]: own };
  return data.properties.some(one => one.name === 'error') ? { [data.name]: { ...own, error } } : { [data.name]: own, Field: { error } };
};

const written = (name: string, value: Plain) => {
  if (value === true) return name;
  if (typeof value === 'string' && !/["\\\n{}<>]/.test(value)) return `${name}="${value}"`;
  return `${name}={${JSON.stringify(value)}}`;
};

/** The code of the example with the chosen properties in it. */
export const codeWith = ({ code, tag }: PartData['play'], { given, state, heard }: Pick<Trial, 'given' | 'state' | 'heard'>): string => {
  if (!tag) return code;
  const values = { ...given, ...(state === 'disabled' || state === 'busy' || state === 'readOnly' ? { [state]: true } : {}) };
  const edits: { from: number; to: number; text: string }[] = [];
  /* A new attribute stands like the last one: on its own line or on the same. */
  const gap = /\s+$/.exec(code.slice(0, tag.attributes.at(-1)?.from ?? 0))?.[0] ?? ' ';
  for (const [name, value] of Object.entries(values)) {
    const at = name === 'children' ? tag.children : tag.attributes.find(one => one.name === name);
    if (name === 'children') {
      if (at) edits.push({ from: at.from, to: at.to, text: /[<>{}]/.test(String(value)) ? `{${JSON.stringify(value)}}` : String(value) });
    } else edits.push(at ? { from: at.from, to: at.to, text: written(name, value) } : { from: tag.end, to: tag.end, text: `${gap}${written(name, value)}` });
  }
  for (const name of heard) edits.push({ from: tag.end, to: tag.end, text: `${gap}${name}={(...all) => console.log(${JSON.stringify(name)}, ...all)}` });
  return edits.toSorted((a, b) => b.from - a.from).reduce((text, { from, to, text: put }) => text.slice(0, from) + put + text.slice(to), code);
};

/** What stands under a field that is shown with an error. */
export const errorText = (language: 'ar' | 'en') => (language === 'ar' ? 'هذه القيمة مستخدمة في سجل آخر' : 'Another record has this value');
