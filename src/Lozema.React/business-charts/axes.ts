import { scaleFor, stepFor } from '../charts/geometry';

const round = (value: number) => Number(value.toPrecision(12));

/** Round numbers around the values, without zero when that is far away. Only for lines: the height of a column has to start at zero. */
const cutScale = (values: readonly number[]): number[] => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const step = stepFor((high - low || Math.abs(high) || 1) / 4);
  const [first, last] = [Math.floor(low / step + 1e-9), Math.ceil(high / step - 1e-9)];
  return Array.from({ length: Math.max(2, last - first + 1) }, (_, index) => round((first + index) * step));
};
export const ticksOf = (values: readonly number[], isCut = false): number[] => (isCut && values.length ? cutScale(values) : scaleFor(values));

/* More of the same steps at both ends. */
const grown = (ticks: readonly number[], before: number, after: number): number[] => {
  const step = ticks[1]! - ticks[0]!;
  return Array.from({ length: before + ticks.length + after }, (_, index) => round(ticks[0]! + (index - before) * step));
};

/** Gives two axes the same number of steps, so that one set of lines serves both. Where both have a zero, it stands at the same height. */
export const aligned = (first: readonly number[], second: readonly number[]): readonly [number[], number[]] => {
  const zeros = [first.indexOf(0), second.indexOf(0)] as const;
  const most = Math.max(...zeros);
  const [one, two] = Math.min(...zeros) < 0 ? [0, 0] : [most - zeros[0], most - zeros[1]];
  const length = Math.max(first.length + one, second.length + two);
  return [grown(first, one, length - first.length - one), grown(second, two, length - second.length - two)];
};
