import { iconNames } from './icon';
import type { AnyIcon, IconDrawing } from './paths';

/* Not in the core file, because few pages have names of icons that come from data. The built file of the quick search holds it, which needs it as well. */
const known = new Map<string, AnyIcon>(iconNames.map(name => [name, name]));

/** Makes icons known by their name, for names that come from data, such as an entry of the quick search or a record of the server. In code pass the drawing itself.
    The first icon of a name stays. */
export function registerIcons(icons: readonly IconDrawing[]): void {
  for (const icon of icons) known.set(icon.name, known.get(icon.name) ?? icon);
}

/** The icon of a name that comes from data, or nothing. */
export const findIcon = (name: string): AnyIcon | undefined => known.get(name);
