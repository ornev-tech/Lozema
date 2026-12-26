export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The worst shape in a row of areas along one side: 1 is a square, more is longer. */
const worst = (areas: readonly number[], side: number) => {
  const sum = areas.reduce((all, area) => all + area, 0);
  return Math.max(...areas.map(area => Math.max((side * side * area) / (sum * sum), (sum * sum) / (side * side * area))));
};

/** Divides a box among values, each with an area of its share and as close to a square as it gets. The way is that of Bruls, Huizing and van Wijk (2000). The values stand from the largest to the smallest and are more than zero. */
export const divide = (values: readonly number[], box: Box): Box[] => {
  const total = values.reduce((sum, value) => sum + value, 0);
  const areas = values.map(value => (value / total) * box.width * box.height);
  const boxes: Box[] = [];
  let { x, y, width, height } = box;
  for (let at = 0; at < areas.length;) {
    const side = Math.min(width, height);
    let end = at + 1;
    while (end < areas.length && worst(areas.slice(at, end + 1), side) <= worst(areas.slice(at, end), side)) end++;
    const row = areas.slice(at, end);
    const depth = side > 0 ? row.reduce((sum, area) => sum + area, 0) / side : 0;
    let from = 0;
    for (const area of row) {
      const length = depth > 0 ? area / depth : 0;
      boxes.push(width >= height ? { x, y: y + from, width: depth, height: length } : { x: x + from, y, width: length, height: depth });
      from += length;
    }
    if (width >= height) [x, width] = [x + depth, Math.max(0, width - depth)];
    else [y, height] = [y + depth, Math.max(0, height - depth)];
    at = end;
  }
  return boxes;
};
