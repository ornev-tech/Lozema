/* Colors as people see them: OKLCH, where the same step of lightness looks the same in every hue. */
export type Rgb = readonly [number, number, number];

export const rgbOf = (hex: string): Rgb => [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;
export const hexOf = (color: Rgb): string => `#${color.map(part => Math.round(part).toString(16).padStart(2, '0')).join('')}`;

const toLinear = (part: number) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4);
const fromLinear = (part: number) => 255 * (part <= 0.0031308 ? 12.92 * part : 1.055 * part ** (1 / 2.4) - 0.055);

export const lightOf = (color: Rgb): number => {
  const [r, g, b] = color.map(toLinear) as unknown as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrastOf = (one: Rgb, other: Rgb): number => {
  const [x, y] = [lightOf(one), lightOf(other)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

export interface Lch { l: number; c: number; h: number }
export const lchOf = (color: Rgb): Lch => {
  const [r, g, b] = color.map(toLinear) as unknown as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: (Math.atan2(y, x) * 180) / Math.PI };
};
const linearOf = ({ l, c, h }: Lch): Rgb => {
  const x = c * Math.cos((h * Math.PI) / 180);
  const y = c * Math.sin((h * Math.PI) / 180);
  const [a, b, d] = [l + 0.3963377774 * x + 0.2158037573 * y, l - 0.1055613458 * x - 0.0638541728 * y, l - 0.0894841775 * x - 1.291485548 * y].map(part => part ** 3) as unknown as Rgb;
  return [4.0767416621 * a - 3.3077115913 * b + 0.2309699292 * d, -1.2684380046 * a + 2.6097574011 * b - 0.3413193965 * d, -0.0041960863 * a - 0.7034186147 * b + 1.707614701 * d];
};
/** The nearest color that a screen can show: the hue and the lightness stay, the strength gives way. */
export const rgbFromLch = (color: Lch): Rgb => {
  const l = Math.min(1, Math.max(0, color.l));
  const fits = (part: Rgb) => part.every(value => value >= -0.0005 && value <= 1.0005);
  let [low, high] = [0, color.c];
  if (fits(linearOf({ ...color, l }))) low = high;
  else for (let step = 0; step < 18; step++) {
    const middle = (low + high) / 2;
    if (fits(linearOf({ ...color, l, c: middle }))) low = middle;
    else high = middle;
  }
  return linearOf({ ...color, l, c: low }).map(part => Math.round(Math.min(255, Math.max(0, fromLinear(Math.max(0, part)))))) as unknown as Rgb;
};

/** A partner of a color, and the contrast that the two need. */
export interface Partner { color: Rgb; least: number }
/** The same hue, as little darker or lighter as is needed to be read beside every partner. Null when no lightness is enough. */
export const readable = (color: Rgb, partners: readonly Partner[]): Rgb | null => {
  const passes = (one: Rgb) => partners.every(partner => contrastOf(one, partner.color) >= partner.least);
  if (passes(color)) return color;
  const start = lchOf(color);
  for (let step = 0.004; step <= 1; step += 0.004) for (const l of [start.l - step, start.l + step]) {
    if (l < 0 || l > 1) continue;
    const other = rgbFromLch({ ...start, l });
    if (passes(other)) return other;
  }
  return null;
};

const between = (one: number, other: number) => Math.abs(((one - other + 540) % 360) - 180);
/** Colors that belong to the brand: near its hue, and more than a tinted gray. */
export const isOfBrand = (color: Rgb, brand: Rgb): boolean => {
  const [one, other] = [lchOf(color), lchOf(brand)];
  return one.c > 0.012 && between(one.h, other.h) < 32;
};
/** The color that stands to the new brand as this one stands to the old: the same lightness, the hue turned, the strength in proportion. */
export const turned = (color: Rgb, from: Rgb, to: Rgb): Rgb => {
  const [one, old, next] = [lchOf(color), lchOf(from), lchOf(to)];
  return rgbFromLch({ l: one.l, c: old.c > 0.001 ? Math.min(0.37, (one.c * next.c) / old.c) : one.c, h: one.h + next.h - old.h });
};
