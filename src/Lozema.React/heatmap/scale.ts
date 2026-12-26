export const LEVELS = 5;

/** The borders between the five tones: equal parts between the least and the largest number. */
export const scaleOf = (values: readonly (number | null)[], min?: number, max?: number): { low: number; high: number } => {
  let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const value of values) if (value !== null) [low, high] = [Math.min(low, value), Math.max(high, value)];
  if (low > high) [low, high] = [0, 0];
  return { low: min ?? low, high: max ?? high };
};

/** 1 for the least to 5 for the most. A number beyond the borders has the tone at the end. */
export const levelOf = (value: number, { low, high }: { low: number; high: number }): number => (high <= low ? 1 : Math.min(LEVELS, Math.max(1, Math.floor(((value - low) / (high - low)) * LEVELS) + 1)));

/** Where a tone starts. */
export const startOf = (level: number, { low, high }: { low: number; high: number }): number => low + ((level - 1) * (high - low)) / LEVELS;
