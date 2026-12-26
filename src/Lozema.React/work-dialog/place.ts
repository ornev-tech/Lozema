export interface DialogSize {
  /** In pixels. */
  width?: number | undefined;
  /** In pixels. */
  height?: number | undefined;
}
/** Where a dialog stands, in pixels from the start and the top of the window. */
export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The person chose the height. Until then it follows the content. */
  isSized: boolean;
}
interface Step {
  x: number;
  y: number;
}
export interface Room {
  width: number;
  height: number;
}
/** Room for a field and its label, and for the head, one line and the buttons. */
export const LEAST = { width: 320, height: 200 };

/* The lower end wins, so nothing goes out at the start or at the top. */
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** The whole dialog stays in the window, so its title and its buttons can always be reached. */
export const moved = (from: Place, by: Step, room: Room): Place => ({
  ...from,
  x: between(from.x + by.x, 0, room.width - from.width),
  y: between(from.y + by.y, 0, room.height - from.height),
});

/** Its end and its lower edge move. At the edge of the window it grows to the other side. */
export const sized = (from: Place, by: Step, room: Room, least: DialogSize = {}, most: DialogSize = {}): Place => {
  const side = (kind: 'width' | 'height', step: number) => {
    const high = Math.min(most[kind] ?? Infinity, room[kind]);
    /* Little content can make it smaller than its smallest size. Then it only grows, without a jump. */
    return between(from[kind] + step, Math.min(least[kind] ?? LEAST[kind], from[kind], high), high);
  };
  return moved({ ...from, width: side('width', by.x), height: side('height', by.y), isSized: true }, { x: 0, y: 0 }, room);
};
