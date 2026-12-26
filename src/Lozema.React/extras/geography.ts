/** Longitude, then latitude, in degrees. */
export type LngLat = readonly [lng: number, lat: number];
export interface View {
  center: LngLat;
  zoom: number;
}
export const TILE = 256;
/* The map of the web ends here: farther north and south it would never end. */
const EDGE = 85.0511;

const sizeAt = (zoom: number) => TILE * 2 ** zoom;
/** Where a place is on the flat map of the whole world, in pixels. */
export const project = ([lng, lat]: LngLat, zoom: number): [x: number, y: number] => {
  const turn = Math.sin((Math.max(-EDGE, Math.min(EDGE, lat)) * Math.PI) / 180);
  return [((lng + 180) / 360) * sizeAt(zoom), (0.5 - Math.log((1 + turn) / (1 - turn)) / (4 * Math.PI)) * sizeAt(zoom)];
};
export const unproject = ([x, y]: readonly [number, number], zoom: number): LngLat => [(x / sizeAt(zoom)) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / sizeAt(zoom)))) * 180) / Math.PI];

/** The closest look that shows all of these places. */
export const fit = (places: readonly LngLat[], width: number, height: number, most: number): View => {
  const flat = places.map(place => project(place, 0));
  const [xs, ys] = [flat.map(([x]) => x), flat.map(([, y]) => y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = 24;
  const scale = Math.min((width - 2 * room) / (right - left || 1e-9), (height - 2 * room) / (bottom - top || 1e-9));
  return { center: unproject([(left + right) / 2, (top + bottom) / 2], 0), zoom: Math.max(0, Math.min(most, Math.log2(Math.max(scale, 1)))) };
};

/** The tiles behind a view: whole levels, drawn a little larger or smaller between two of them. */
export const tilesOf = (view: View, width: number, height: number, [least, most]: readonly [number, number]) => {
  const level = Math.max(least, Math.min(most, Math.round(view.zoom)));
  const size = TILE * 2 ** (view.zoom - level);
  const [x, y] = project(view.center, view.zoom);
  const [left, top] = [x - width / 2, y - height / 2];
  const count = 2 ** level;
  const tiles: { key: string; x: number; y: number; z: number; left: number; top: number }[] = [];
  for (let row = Math.max(0, Math.floor(top / size)); row <= Math.min(count - 1, Math.floor((top + height) / size)); row++)
    for (let column = Math.floor(left / size); column <= Math.floor((left + width) / size); column++)
      /* East of the last tile the world starts again. */
      tiles.push({ key: `${level}/${column}/${row}`, x: ((column % count) + count) % count, y: row, z: level, left: column * size - left, top: row * size - top });
  return { size, tiles };
};

/** Five steps of one color. Regions of the same value are always in the same step. */
export const stepsOf = (values: readonly number[]) => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const count = low === high ? 1 : 5;
  const width = (high - low) / count;
  return {
    steps: Array.from({ length: count }, (_, at) => [low + width * at, low + width * (at + 1)] as const),
    stepOf: (value: number) => (count === 1 ? 4 : Math.min(count - 1, Math.floor((value - low) / width))),
    first: 5 - count,
  };
};
