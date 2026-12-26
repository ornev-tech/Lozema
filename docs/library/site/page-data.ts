/* What the build writes into each page of the library. */
export interface Property {
  name: string;
  type: string;
  kind: 'boolean' | 'choice' | 'string' | 'number' | 'node' | 'event' | 'other';
  values?: (string | number)[];
  required: boolean;
  initial?: string;
  words: string;
  /** Seen only after a press, so no still picture of it is drawn. */
  still?: false;
  /** How it is written in one of the examples of the page. */
  example?: string;
  /** What a handler is given, and what it should return. */
  gives?: { name: string; type: string }[];
  returns?: string;
  /** Properties that an event works together with, such as `value` with `onChange`. */
  related?: string[];
  /** From the comment in the source. Without it nothing is known. */
  deprecated?: string;
  since?: string;
  /** What a control of the page itself starts with. */
  start?: string | number | boolean;
}
/** One attribute in the code of the playground. `bound` ones come from the state of the example. */
export interface Attribute {
  name: string;
  from: number;
  to: number;
  value?: string | number | boolean;
  bound?: boolean;
}
export interface Play {
  code: string;
  /** The first `<Name ...>` in the code. Missing for what is not a component, such as the colors. */
  tag?: { end: number; attributes: Attribute[]; children?: Omit<Attribute, 'name'> };
  /** The example stands in a `Field`, which can show an error. */
  field: boolean;
}
export interface UsageWords {
  when: string;
  not: string;
  keys: { keys: string; words: string }[];
  reader: string;
  arabic: string;
  near: { name: string; title: string }[];
  anatomy: { name: string; isCode: boolean; words: string }[];
  responsive: string;
  performance: string;
  right: string[];
  wrong: string[];
  limits: string[];
  changes: { version: string; words: string }[];
  methods: { name: string; type: string; words: string }[];
  /** Parts of the page that make no sense for this one, each with the reason. */
  omitted: { section: string; title: string; words: string }[];
}
/** A variant or a state that the page shows. */
export interface Look {
  id: string;
  /** How it stands in the code. */
  written?: string;
  given?: Given;
  state?: 'hover' | 'focus' | 'pressed' | 'disabled' | 'busy' | 'readOnly' | 'error';
}
/** What a person does to reach a state: the kind, where, and what. */
export type Act = readonly [kind: 'press' | 'focus' | 'leave' | 'hover' | 'point' | 'pull' | 'type' | 'key' | 'file' | 'clipboard' | 'paper' | 'see', ...more: string[]];
/** A state that the page shows with an example of its own, see states.mjs. */
export interface Scene {
  id: string;
  title: string;
  /** The name of the example in scenes.tsx, or of the page. */
  draw: string;
  act?: readonly Act[];
  /** Only a wide screen shows it. */
  isWide?: boolean;
  code: string;
}
/** `react`, `serenity`, `csharp`, `html` and `css`, for each language of code that a page shows. */
export type Codes = Partial<Record<'react' | 'serenity' | 'csharp' | 'html' | 'css', string>>;
export interface PartData {
  name: string;
  /** The names in the texts that have a page of their own. */
  linked: string[];
  /** Files of the application that use it, the shortest first. */
  inUse: { file: string; href: string }[];
  title: string;
  use: string;
  group: string;
  /** The area that the group stands in, for the way back. */
  area: { text: string; href: string };
  from: string;
  id: string;
  version: string;
  status: 'preview' | 'stable' | 'deprecated';
  codes: Codes;
  /** The page has controls of its own for the playground, and its example receives their values. */
  controls?: Property[];
  /** The example is a whole document: it is shown in a frame everywhere. */
  frame: boolean;
  /** The example needs the scripts and style sheets of the admin framework. */
  framework: boolean;
  permissions: string;
  /** Pages of the components that a pattern is made of. */
  uses: { name: string; title: string }[];
  looks: Look[];
  scenes: Scene[];
  properties: Property[];
  /** It also takes the attributes of HTML. */
  html: boolean;
  /** Something opens over the page, which needs room. */
  tall: boolean;
  play: Play;
  usage: UsageWords;
  tests: { file: string; href: string; names: string[] }[];
}
/** What can stand in an address: data, never code. */
export type Plain = string | number | boolean | null | readonly Plain[] | { readonly [name: string]: Plain };
export type Given = Readonly<Record<string, Plain>>;
