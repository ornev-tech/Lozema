export interface FlowNode {
  id: string;
  name: string;
}
export interface FlowLink {
  from: string;
  to: string;
  /** More than zero. */
  value: number;
}
export interface PlacedNode extends FlowNode {
  /** The column, from 0 at the side where the flow starts. */
  column: number;
  /** What flows through it: the larger of what comes in and what goes out. */
  value: number;
  top: number;
  height: number;
}
export interface PlacedLink extends FlowLink {
  /** The middle of the band at its start and at its end. */
  fromY: number;
  toY: number;
  thickness: number;
}

/** The column of each node: one after the last node that flows into it. A flow that comes back to where it started has no such order. */
const columnsOf = (nodes: readonly FlowNode[], links: readonly FlowLink[]): Map<string, number> => {
  const columns = new Map<string, number>();
  const onWay = new Set<string>();
  const visit = (id: string): number => {
    const known = columns.get(id);
    if (known !== undefined) return known;
    if (onWay.has(id)) throw new RangeError(`The flow comes back to "${nodes.find(node => node.id === id)?.name ?? id}". A flow chart goes in one direction only.`);
    onWay.add(id);
    const column = Math.max(-1, ...links.filter(link => link.to === id).map(link => visit(link.from))) + 1;
    onWay.delete(id);
    columns.set(id, column);
    return column;
  };
  for (const { id } of nodes) visit(id);
  return columns;
};

/** How often the order inside the columns is improved. More changes nothing that can be seen. */
const ROUNDS = 6;

/** Places the nodes in columns and the bands between them, with as few crossings as a simple way finds. The same data always gives the same picture. */
export const placeFlows = (nodes: readonly FlowNode[], links: readonly FlowLink[], height: number, gap: number): { nodes: PlacedNode[]; links: PlacedLink[]; columns: number } => {
  const ids = new Set(nodes.map(node => node.id));
  for (const { from, to, value } of links) {
    if (!ids.has(from) || !ids.has(to)) throw new RangeError(`A flow goes from "${from}" to "${to}", but there is no node for both.`);
    if (!(value > 0)) throw new RangeError(`The flow from "${from}" to "${to}" is ${value}. A flow is more than zero.`);
  }
  const columnOf = columnsOf(nodes, links);
  const sum = (list: readonly FlowLink[]) => list.reduce((all, { value }) => all + value, 0);
  const placed = nodes.map((node): PlacedNode => ({ ...node, column: columnOf.get(node.id)!, value: Math.max(sum(links.filter(link => link.to === node.id)), sum(links.filter(link => link.from === node.id))), top: 0, height: 0 })).filter(node => node.value > 0);
  const byId = new Map(placed.map(node => [node.id, node]));
  const count = Math.max(0, ...placed.map(node => node.column + 1));
  const columns = Array.from({ length: count }, (_, at) => placed.filter(node => node.column === at));

  const scale = Math.min(...columns.map(column => Math.max(height / 4, height - gap * (column.length - 1)) / column.reduce((all, { value }) => all + value, 0)));
  for (const node of placed) node.height = node.value * scale;
  const middle = ({ top, height: own }: PlacedNode) => top + own / 2;
  /** Puts a column below each other in its present order, in the middle of the picture. */
  const stack = (column: readonly PlacedNode[]) => {
    const all = column.reduce((total, node) => total + node.height, 0);
    const room = column.length > 1 ? Math.min(gap, Math.max(0, height - all) / (column.length - 1)) : 0;
    let top = Math.max(0, height - all - room * (column.length - 1)) / 2;
    for (const node of column) {
      node.top = top;
      top += node.height + room;
    }
  };
  for (const column of columns) stack(column);
  /* Each node wants to stand where its flows come from, and then where they go. */
  const wish = (node: PlacedNode, isForward: boolean) => {
    const near = links.filter(link => (isForward ? link.to : link.from) === node.id);
    return near.length ? near.reduce((all, link) => all + middle(byId.get(isForward ? link.from : link.to)!) * link.value, 0) / sum(near) : middle(node);
  };
  for (let round = 0; round < ROUNDS; round++) {
    const isForward = round % 2 === 0;
    for (const column of isForward ? columns : columns.toReversed()) {
      const wishes = new Map(column.map(node => [node, wish(node, isForward)]));
      column.sort((a, b) => wishes.get(a)! - wishes.get(b)!);
      stack(column);
    }
  }

  const starts = new Map(placed.map(({ id, top }) => [id, { out: top, in: top }]));
  const bands = links.map((link): PlacedLink => ({ ...link, thickness: link.value * scale, fromY: 0, toY: 0 }));
  for (const band of bands.toSorted((a, b) => middle(byId.get(a.to)!) - middle(byId.get(b.to)!))) {
    const place = starts.get(band.from)!;
    band.fromY = place.out + band.thickness / 2;
    place.out += band.thickness;
  }
  for (const band of bands.toSorted((a, b) => middle(byId.get(a.from)!) - middle(byId.get(b.from)!))) {
    const place = starts.get(band.to)!;
    band.toY = place.in + band.thickness / 2;
    place.in += band.thickness;
  }
  return { nodes: columns.flat(), links: bands, columns: count };
};
