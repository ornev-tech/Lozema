import { iconPaths, type AnyIcon, type IconDrawing, type IconName } from './paths';

export const iconNames = /* @__PURE__ */ Object.keys(iconPaths) as IconName[];

/* Icons that point along the line of reading. All others look the same in both directions: a clock, a check mark or a search glass never turns around. */
const directional: ReadonlySet<IconName> = new Set(['next', 'back', 'last', 'first', 'arrow', 'out', 'send', 'list', 'panel']);

/* A name has neither a path nor a direction, so what follows ?? is read for names only. */
/** The line of an icon. */
export const iconPath = (icon: AnyIcon): string => (icon as IconDrawing).path ?? iconPaths[icon as IconName];

/** The classes of an icon. An icon that points somewhere turns around in Arabic; `more` is drawn as three dots. */
export const iconClass = (icon: AnyIcon): string => `lz-icon${(icon as IconDrawing).turns ?? directional.has(icon as IconName) ? ' lz-flip' : ''}${icon === 'more' ? ' lz-icon-dots' : ''}`;

/** The markup of an icon, for pages without React. It is decoration: the button or the text beside it carries the name. */
export const iconMarkup = (icon: AnyIcon): string => `<svg class="${iconClass(icon)}" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath(icon)}"/></svg>`;
