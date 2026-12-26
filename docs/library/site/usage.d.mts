import type { Section } from './sections.mjs';

type Both = [ar: string, en: string];
export interface Usage {
  when: Both;
  not: Both;
  /** Each key is `next`, `prev`, `up`, `down` or written as it stands on the keyboard. `+` joins keys pressed together. */
  keys?: [keys: string, ar: string, en: string][];
  reader: Both;
  arabic: Both;
  near: string;
  /** The parts of the component, by the name they have in the code or on the screen. */
  anatomy?: [name: string, ar: string, en: string][];
  responsive?: Both;
  performance?: Both;
  right?: Both[];
  wrong?: Both[];
  limits?: Both[];
  changes?: [version: string, ar: string, en: string][];
  methods?: [name: string, type: string, ar: string, en: string][];
  /** Parts of the page that make no sense for this one, each with the reason. */
  omit?: Partial<Record<Section, Both>>;
}
export const usage: Record<string, Usage>;
