/** What somebody drew or typed. It is a picture or a name, not a proof of who signed. */
export type Signature =
  /** The lines as SVG paths, in a box of `width` by `height`. */
  | { kind: 'drawn'; lines: readonly string[]; width: number; height: number }
  | { kind: 'typed'; name: string };

const step = (value: number) => Number(value.toFixed(1));

/** A smooth line through the points where the pen was. A tap becomes a dot. */
export const lineThrough = (points: readonly (readonly [x: number, y: number])[]): string => {
  const [first, ...rest] = points;
  if (!first) return '';
  let path = `M${step(first[0])} ${step(first[1])}`;
  if (!rest.length) return `${path}h0`;
  for (const [at, [x, y]] of rest.entries()) {
    const next = rest[at + 1];
    /* Each point pulls the line, which passes the middle between two of them. */
    path += next ? `Q${step(x)} ${step(y)} ${step((x + next[0]) / 2)} ${step((y + next[1]) / 2)}` : `L${step(x)} ${step(y)}`;
  }
  return path;
};

const isLine = (line: string) => /^[MQLh\d. -]+$/.test(line);

/** A drawn signature as an SVG picture, to store it or to print it. Null for a typed one. */
export const signatureSvg = (signature: Signature): string | null =>
  signature.kind === 'typed'
    ? null
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Number(signature.width)} ${Number(signature.height)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${signature.lines.filter(isLine).map(line => `<path d="${line}"/>`).join('')}</svg>`;
