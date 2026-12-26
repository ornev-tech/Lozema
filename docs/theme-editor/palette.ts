import type { ColorPair } from '../../tests/tokens/color-pairs';
import { hexOf, isOfBrand, readable, rgbOf, turned, type Partner } from './color';
import { measure, reader, type Measured } from './contrast';
import { keepsItsHue } from './theme';

/** Everything that stands beside this color, and the contrast that each needs. */
const partnersOf = (name: string, scope: HTMLElement, pairs: readonly Measured[]): Partner[] => {
  const read = reader(scope);
  const found = pairs.filter(pair => pair.required && pair.mark !== pair.surface).flatMap(pair =>
    pair.mark === name ? [{ color: read.color(pair.surface), least: pair.least }] : pair.surface === name ? [{ color: read.color(pair.mark, name), least: pair.least }] : []);
  read.done();
  return found;
};

/** The nearest color of the same hue that is easy to read everywhere it is used, or null when only the other side can change. */
export const suggestionFor = (name: string, scope: HTMLElement, pairs: readonly Measured[]): string | null => {
  const read = reader(scope);
  const now = read.color(name);
  read.done();
  const found = readable(now, partnersOf(name, scope, pairs));
  return found && hexOf(found);
};

const ROUNDS = 12;
/** All colors of a theme that carry the hue of its brand, turned to another brand. The lightness of each stays, so that the steps between them stay too;
    where a pair would then be hard to read, the color is made as little darker or lighter as is needed. The same goes for the color of a chart that the
    theme itself shows too pale, whatever its hue. `scope` wears the theme. */
export const paletteFrom = (brand: string, names: readonly string[], scope: HTMLElement, pairs: readonly ColorPair[]): Record<string, string> => {
  const read = reader(scope);
  const [from, to] = [read.color('accent'), rgbOf(brand)];
  const solid = names.filter(name => !keepsItsHue(name) && read.text(name).startsWith('rgb('));
  const made: Record<string, string> = Object.fromEntries(solid.map(name => [name, read.color(name)] as const).filter(([, color]) => isOfBrand(color, from)).map(([name, color]) => [name, hexOf(turned(color, from, to))]));
  made['accent'] = brand;
  read.done();
  const before = new Map<string, string>();
  const paint = (name: string) => {
    if (!before.has(name)) before.set(name, scope.style.getPropertyValue(`--lozema-${name}`));
    scope.style.setProperty(`--lozema-${name}`, made[name]!);
  };
  for (const name of Object.keys(made)) paint(name);
  for (let round = 0; round < ROUNDS; round++) {
    const measured = measure(scope, pairs);
    const weak = measured.filter(pair => pair.weak && pair.required);
    let isBetter = false;
    for (const pair of weak) for (const name of [pair.mark, pair.surface]) {
      if (!(name in made) && !name.startsWith('chart-')) continue;
      const other = suggestionFor(name, scope, measured);
      if (!other || other === made[name]) continue;
      made[name] = other;
      paint(name);
      isBetter = true;
      break;
    }
    if (!isBetter) break;
  }
  for (const [name, value] of before) scope.style.setProperty(`--lozema-${name}`, value);
  return made;
};
