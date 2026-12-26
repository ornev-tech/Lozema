/** A point on a circle around 0, by the clock from the top. `turn` is a share of the whole circle. */
export const pointAt = (turn: number, radius: number): [x: number, y: number] => {
  const angle = (turn - 0.25) * 2 * Math.PI;
  return [Number((radius * Math.cos(angle)).toFixed(2)), Number((radius * Math.sin(angle)).toFixed(2))];
};

/** A closed line through a value for each category. Where a value is missing the line stops, and starts again at the next one. */
export const roundPath = (radii: readonly (number | null)[]): string => {
  const count = radii.length;
  const points = radii.map((radius, at) => (radius === null ? null : pointAt(at / count, radius).join(' ')));
  if (points.every(point => point !== null)) return `M${points.join('L')}Z`;
  /* It goes around once more, so that the last value is joined with the first. */
  let path = '';
  for (const [at, point] of points.entries()) {
    if (point === null) continue;
    const next = points[(at + 1) % count];
    path += next ? `M${point}L${next}` : points.at(at - 1) ? '' : `M${point}h0`;
  }
  return path;
};

/** The category under a point, from the middle of the circle. */
export const categoryAt = (x: number, y: number, count: number): number => {
  const turn = Math.atan2(y, x) / (2 * Math.PI) + 0.25;
  return ((Math.round(turn * count) % count) + count) % count;
};
