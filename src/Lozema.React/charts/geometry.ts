/** The round step next above a size: 1, 2, 2.5 or 5 of its tens. */
export const stepFor = (raw: number): number => {
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5].find(size => size * power >= raw * (1 - 1e-9)) ?? 10) * power;
};

/** Round numbers for the value axis. Zero is always among them: a cut axis makes small differences look large. */
export const scaleFor = (values: readonly number[], steps = 4): number[] => {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values) || (low ? 0 : 1);
  const step = stepFor((high - low) / steps);
  const [first, last] = [Math.floor(low / step + 1e-9), Math.ceil(high / step - 1e-9)];
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toPrecision(12)));
};

/** A line that stops where a value is missing and starts again after it. A lone value becomes a dot, by the round ends of the line. */
export const linePath = (points: readonly (readonly [x: number, y: number] | null)[]): string => {
  let path = '';
  for (const [index, point] of points.entries()) {
    if (!point) continue;
    const [x, y] = point.map(size => Number(size.toFixed(1)));
    path += `${points[index - 1] ? 'L' : 'M'}${x} ${y}`;
    if (!points[index - 1] && !points[index + 1]) path += 'h0';
  }
  return path;
};

/** What lies between a line and zero. Each piece of the line has its own, so that a gap stays empty. */
export const areaPath = (line: string, zero: number): string => line.replace(/M([\d.-]+)[^M]*/g, `$&V${zero}H$1Z`);

/** A column from the zero line, with round corners at its far end only. */
export const columnPath = (x: number, width: number, from: number, to: number, round = true): string => {
  const corner = round ? Math.min(4, width / 2, Math.abs(from - to)) : 0;
  const back = from > to ? corner : -corner;
  return `M${x} ${from}V${to + back}Q${x} ${to} ${x + corner} ${to}H${x + width - corner}Q${x + width} ${to} ${x + width} ${to + back}V${from}Z`;
};
