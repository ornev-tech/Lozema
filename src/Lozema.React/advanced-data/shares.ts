export interface Part {
  id: string;
  name: string;
  /** Zero or more. Parts of a whole cannot be less than nothing. */
  value: number;
}
export interface Share extends Part {
  /** From 0 to 1. */
  share: number;
  /** Where it begins in the whole, from 0 to 1. */
  from: number;
}
/** More than six parts cannot be told apart. The last one is then "Other". */
export const MOST_PARTS = 6;

export const sharesOf = (parts: readonly Part[]): Share[] => {
  if (parts.length > MOST_PARTS) throw new RangeError(`A whole shows at most ${MOST_PARTS} parts, not ${parts.length}. Put the rest together as Other.`);
  const wrong = parts.find(part => !(part.value >= 0));
  if (wrong) throw new RangeError(`"${wrong.name}" is ${wrong.value}. A part of a whole is zero or more.`);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  let from = 0;
  return parts.map(part => {
    const share = total ? part.value / total : 0;
    const one = { ...part, share, from };
    from += share;
    return one;
  });
};

const point = (turn: number, radius: number, center: number) => {
  const angle = (turn - 0.25) * 2 * Math.PI;
  return `${(center + radius * Math.cos(angle)).toFixed(2)} ${(center + radius * Math.sin(angle)).toFixed(2)}`;
};
/** A piece of a ring, by the clock from the top. The turns are shares of the whole circle. */
export const ringPath = (from: number, to: number, center: number, outer: number, inner: number): string => {
  /* A whole circle starts and ends at one point, which draws nothing. It is made of two halves. */
  if (to - from > 0.9999) return ringPath(from, from + 0.5, center, outer, inner) + ringPath(from + 0.5, from + 1, center, outer, inner);
  const isLarge = to - from > 0.5 ? 1 : 0;
  return `M${point(from, outer, center)}A${outer} ${outer} 0 ${isLarge} 1 ${point(to, outer, center)}L${point(to, inner, center)}A${inner} ${inner} 0 ${isLarge} 0 ${point(from, inner, center)}Z`;
};
