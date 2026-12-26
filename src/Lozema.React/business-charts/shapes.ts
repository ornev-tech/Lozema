/* Every shape of one radius has the area of the circle, so that no group looks larger than another. */
const drawn = [
  (r: number) => `m${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`,
  (r: number) => `m${-r * 0.886} ${-r * 0.886}h${r * 1.772}v${r * 1.772}h${-r * 1.772}z`,
  (r: number) => `m0 ${-r * 1.555}l${r * 1.347} ${r * 2.333}h${-r * 2.694}z`,
  (r: number) => `m0 ${-r * 1.253}l${r * 1.253} ${r * 1.253}l${-r * 1.253} ${r * 1.253}l${-r * 1.253} ${-r * 1.253}z`,
  (r: number) => { const c = r * 0.793; return `m${-c / 2} ${-c * 1.5}h${c}v${c}h${c}v${c}h${-c}v${c}h${-c}v${-c}h${-c}v${-c}h${c}z`; },
];

/** The outline of a point around a place, by the place of its group: circle, square, triangle, diamond, cross. */
export const shapeAt = (group: number, x: number, y: number, radius: number): string => `M${x.toFixed(1)} ${y.toFixed(1)}${drawn[group]!(radius).replace(/\d+\.\d{3,}/g, number => Number(number).toFixed(2))}`;

/** The radius of a bubble. Its area carries the value: four times the value is twice as wide. */
export const radiusOf = (value: number, most: number, widest: number, smallest: number): number => Math.max(smallest, most > 0 ? Math.sqrt(Math.max(0, value) / most) * widest : 0);
