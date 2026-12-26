import type { ColorPair } from '../../tests/tokens/color-pairs';
import { contrastOf, hexOf, type Rgb } from './color';

export interface Measured {
  mark: string;
  surface: string;
  where: string;
  least: number;
  ratio: number;
  /** WCAG asks for nothing on the edge of a button that has a label, or on disabled text. */
  required: boolean;
  weak: boolean;
}
/** Reads colors as the browser shows them inside `scope`. */
export const reader = (scope: HTMLElement) => {
  const probe = scope.appendChild(document.createElement('i'));
  probe.hidden = true;
  /* A see-through mark lies on the surface of its pair, a see-through surface on the menu or the header. */
  const color = (name: string, under = name.startsWith('nav-') && name !== 'nav-bg' ? 'nav-bg' : name === 'header-bg' ? 'bg-page' : 'header-bg'): Rgb => {
    probe.style.setProperty('color', `var(--lozema-${name})`);
    const [r = 0, g = 0, b = 0, a = 1] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number);
    if (a === 1) return [r, g, b];
    /* A page that is see-through itself stands on white. */
    const below = name === 'bg-page' ? [255, 255, 255] as const : color(under);
    return [r, g, b].map((v, i) => Math.round(v * a + below[i]! * (1 - a))) as unknown as Rgb;
  };
  return {
    color,
    hex: (name: string) => hexOf(color(name)),
    /** As written, see-through or not. */
    text: (name: string) => {
      probe.style.setProperty('color', `var(--lozema-${name})`);
      return getComputedStyle(probe).color;
    },
    done: () => probe.remove(),
  };
};

/** The contrast of every pair of colors that components use together. */
export const measure = (scope: HTMLElement, pairs: readonly ColorPair[]): Measured[] => {
  const { color, done } = reader(scope);
  const found = pairs.map(([mark, surface, least, where]) => {
    const ratio = contrastOf(color(mark, surface), color(surface));
    const required = mark !== 'button-border' && !where.includes('not required');
    return { mark, surface, where, least, ratio, required, weak: ratio < least };
  });
  done();
  return found;
};
