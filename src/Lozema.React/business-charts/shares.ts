/** Places along a row of the picture, in percent from the left. They start at the side where reading starts, and zero is always among them. */
export const sharesOf = (values: readonly number[], isRtl: boolean) => {
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const at = (value: number) => {
    const share = ((Math.min(high, Math.max(low, value)) - low) / (high - low || 1)) * 100;
    return isRtl ? 100 - share : share;
  };
  return {
    at: (value: number) => `${at(value)}%`,
    between: (from: number, to: number) => ({ x: `${Math.min(at(from), at(to))}%`, width: `${Math.abs(at(from) - at(to))}%` }),
  };
};
