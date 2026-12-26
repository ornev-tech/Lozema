export interface DiagramNode {
  id: string;
  name: string;
  /** One short line below the name, such as who does it. */
  note?: string | undefined;
  /** A decision has a pointed shape, the start and the end a round one. */
  kind?: 'step' | 'decision' | 'end' | undefined;
  /** Draws the edge in this tone. Say what it means in `note` too. */
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | undefined;
  /** Where somebody put it, in pixels from the corner where reading starts. Without it the diagram finds the place. */
  at?: { x: number; y: number } | undefined;
}
export interface DiagramLink {
  from: string;
  to: string;
  /** Stands beside the line, such as "Yes". */
  name?: string | undefined;
}
export type Direction = 'across' | 'down';
export interface Point {
  x: number;
  y: number;
}
export interface PlacedNode extends DiagramNode, Point {
  /** Where the diagram would put it. */
  own: Point;
}
export interface PlacedLink extends DiagramLink {
  key: string;
  path: string;
  /** The head of the arrow. */
  head: string;
  middle: Point;
}

export const WIDTH = 168;
export const HEIGHT = 56;
/** Between the layers, with room for a word on the line, and between two nodes of one layer. */
const LAYER_GAP = { across: 80, down: 56 };
const NODE_GAP = 24;
/** What a line that passes a layer needs there. */
const LINE_ROOM = 12;
const ROUNDS = 8;
/** Free room around everything, so that a focus ring and a line that turns back are not cut. */
export const EDGE = 16;

interface Spot {
  id: string;
  layer: number;
  size: number;
  at: number;
}

/** The links that lead back to a node before them. They take part in the order as if they were turned around. */
const backwards = (nodes: readonly DiagramNode[], links: readonly DiagramLink[]): Set<DiagramLink> => {
  const back = new Set<DiagramLink>();
  const state = new Map<string, 'open' | 'done'>();
  /* Without calls inside calls: a chain of thousands of steps must not end the page. */
  for (const { id: root } of nodes) {
    if (state.has(root)) continue;
    const way = [{ id: root, next: links.filter(link => link.from === root) }];
    state.set(root, 'open');
    while (way.length) {
      const here = way.at(-1)!;
      const link = here.next.shift();
      if (!link) {
        state.set(here.id, 'done');
        way.pop();
      } else if (state.get(link.to) === 'open') back.add(link);
      else if (!state.has(link.to)) {
        state.set(link.to, 'open');
        way.push({ id: link.to, next: links.filter(one => one.from === link.to) });
      }
    }
  }
  return back;
};

const layersOf = (nodes: readonly DiagramNode[], ends: readonly (readonly [string, string])[]): Map<string, number> => {
  const layers = new Map(nodes.map(node => [node.id, 0]));
  const open = new Map(nodes.map(node => [node.id, ends.filter(([, to]) => to === node.id).length]));
  const ready = nodes.filter(node => !open.get(node.id)).map(node => node.id);
  for (const id of ready) {
    for (const [from, to] of ends) {
      if (from !== id) continue;
      layers.set(to, Math.max(layers.get(to)!, layers.get(id)! + 1));
      open.set(to, open.get(to)! - 1);
      if (!open.get(to)) ready.push(to);
    }
  }
  return layers;
};

/** Every node in a layer after the ones that lead to it, with few crossings, and lines that go around the nodes between. The same data always gives the same picture. */
const arrange = (nodes: readonly DiagramNode[], links: readonly DiagramLink[], direction: Direction) => {
  const back = backwards(nodes, links);
  const ends = links.map(link => (back.has(link) ? [link.to, link.from] : [link.from, link.to]) as [string, string]);
  const layerOf = layersOf(nodes, ends);
  const [along, cross] = direction === 'across' ? [WIDTH, HEIGHT] : [HEIGHT, WIDTH];
  const layers: Spot[][] = [];
  const put = (spot: Spot) => (layers[spot.layer] ??= []).push(spot);
  const spots = new Map<string, Spot>();
  const before = new Map<Spot, Spot[]>();
  const after = new Map<Spot, Spot[]>();
  const make = (id: string, layer: number, size: number) => {
    const spot = { id, layer, size, at: 0 };
    spots.set(id, spot);
    before.set(spot, []);
    after.set(spot, []);
    put(spot);
    return spot;
  };
  for (const { id } of nodes) make(id, layerOf.get(id)!, cross);
  const ways = ends.map(([from, to], index) => {
    const passes: Spot[] = [];
    for (let layer = layerOf.get(from)! + 1; layer < layerOf.get(to)!; layer += 1) passes.push(make(`${index} ${layer}`, layer, LINE_ROOM));
    const chain = [spots.get(from)!, ...passes, spots.get(to)!];
    chain.slice(1).forEach((spot, at) => {
      before.get(spot)!.push(chain[at]!);
      after.get(chain[at]!)!.push(spot);
    });
    return passes;
  });

  const mean = (list: readonly Spot[], own: number) => (list.length ? list.reduce((sum, one) => sum + one.at, 0) / list.length : own);
  /* As near to where each one wants to be as the others allow. */
  const settle = (layer: Spot[], wanted: ReadonlyMap<Spot, number>) => {
    let end = -Infinity;
    for (const spot of layer) {
      spot.at = Math.max(wanted.get(spot)!, end + spot.size / 2);
      end = spot.at + spot.size / 2 + NODE_GAP;
    }
    const off = layer.reduce((sum, spot) => sum + spot.at - wanted.get(spot)!, 0) / layer.length;
    for (const spot of layer) spot.at -= off;
  };
  for (const layer of layers) settle(layer, new Map(layer.map(spot => [spot, 0])));
  for (let round = 0; round < ROUNDS; round += 1) {
    const isForward = round % 2 === 0;
    for (const layer of isForward ? layers : layers.toReversed()) {
      const wanted = new Map(layer.map(spot => [spot, mean((isForward ? before : after).get(spot)!, spot.at)]));
      layer.sort((a, b) => wanted.get(a)! - wanted.get(b)!);
      settle(layer, wanted);
    }
  }
  const least = Math.min(0, ...layers.flat().map(spot => spot.at - spot.size / 2));
  const place = (spot: Spot, size: number): Point => {
    const [far, high] = [spot.layer * (along + LAYER_GAP[direction]), Math.round(spot.at - size / 2 - least)];
    return direction === 'across' ? { x: far, y: high } : { x: high, y: far };
  };
  return { spots: new Map(nodes.map(node => [node.id, place(spots.get(node.id)!, cross)])), ways: ways.map((passes, index) => {
    const points = passes.map(spot => place(spot, 0));
    return back.has(links[index]!) ? points.toReversed() : points;
  }) };
};

type Side = 'start' | 'end' | 'top' | 'bottom';
const outOf: Record<Side, Point> = { start: { x: -1, y: 0 }, end: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } };
/** Which sides of two nodes look at each other. In the direction of reading first. */
const sidesOf = (from: Point, to: Point, direction: Direction): [Side, Side] => {
  const across: [Side, Side] | null = to.x >= from.x + WIDTH ? ['end', 'start'] : to.x + WIDTH <= from.x ? ['start', 'end'] : null;
  const down: [Side, Side] | null = to.y >= from.y + HEIGHT ? ['bottom', 'top'] : to.y + HEIGHT <= from.y ? ['top', 'bottom'] : null;
  return (direction === 'across' ? across ?? down : down ?? across) ?? ['end', 'start'];
};
/** How far the outline of a node stands in from its box, at a distance from the middle of that side. */
const inset = (kind: DiagramNode['kind'], side: Side, off: number) => {
  if (side === 'top' || side === 'bottom') return 0;
  const half = HEIGHT / 2;
  return kind === 'decision' ? (Math.abs(off) / half) * POINT : kind === 'end' ? half - Math.sqrt(half ** 2 - off ** 2) : 0;
};
/** How far the point of a decision stands out. */
export const POINT = 16;
const HEAD = 7;

/** The outline of a node, seen from its corner. */
export const outline = (kind: DiagramNode['kind']): string => {
  if (kind === 'decision') return `M${POINT} 0H${WIDTH - POINT}L${WIDTH} ${HEIGHT / 2}L${WIDTH - POINT} ${HEIGHT}H${POINT}L0 ${HEIGHT / 2}Z`;
  const r = kind === 'end' ? HEIGHT / 2 : 6;
  return `M${r} 0H${WIDTH - r}A${r} ${r} 0 0 1 ${WIDTH} ${r}V${HEIGHT - r}A${r} ${r} 0 0 1 ${WIDTH - r} ${HEIGHT}H${r}A${r} ${r} 0 0 1 0 ${HEIGHT - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
};

/** A line that leaves and arrives straight, through the points between. */
export const curve = (from: Point, out: Point, to: Point, into: Point, via: readonly Point[] = [], direction: Direction = 'across'): string => {
  const flow = direction === 'across' ? { x: Math.sign(to.x - from.x) || 1, y: 0 } : { x: 0, y: Math.sign(to.y - from.y) || 1 };
  const all = [{ ...from, way: out }, ...via.map(point => ({ ...point, way: flow })), { ...to, way: { x: -into.x, y: -into.y } }];
  return all.slice(1).reduce((path, end, at) => {
    const start = all[at]!;
    const bend = Math.max(20, (Math.abs(start.way.x) ? Math.abs(end.x - start.x) : Math.abs(end.y - start.y)) / 2);
    return `${path}C${start.x + start.way.x * bend} ${start.y + start.way.y * bend} ${end.x - end.way.x * bend} ${end.y - end.way.y * bend} ${end.x} ${end.y}`;
  }, `M${from.x} ${from.y}`);
};

/** Places everything. All in one direction of reading; the drawing turns it over for Arabic. */
export const placeDiagram = (nodes: readonly DiagramNode[], given: readonly DiagramLink[], direction: Direction): { nodes: PlacedNode[]; links: PlacedLink[]; width: number; height: number } => {
  const ids = new Set(nodes.map(node => node.id));
  const lost = given.find(link => !ids.has(link.from) || !ids.has(link.to));
  if (lost) throw new RangeError(`A link goes from "${lost.from}" to "${lost.to}", but there is no node for both.`);
  /* The same two nodes twice would draw one line on the other, and a node that leads to itself has no line here. */
  const links = given.filter((link, at) => link.from !== link.to && given.findIndex(one => one.from === link.from && one.to === link.to) === at);
  const { spots, ways } = arrange(nodes, links, direction);
  const placed = nodes.map((node): PlacedNode => ({ ...node, ...(node.at ?? spots.get(node.id)!), own: spots.get(node.id)! }));
  const byId = new Map(placed.map(node => [node.id, node]));

  const ends = links.map(link => {
    const [from, to] = [byId.get(link.from)!, byId.get(link.to)!];
    const [out, into] = sidesOf(from, to, direction);
    return { link, from, to, out, into };
  });
  /* Several lines at one side share it, in the order of where they come from, so that they do not cross at once. */
  const portOf = (node: PlacedNode, side: Side, index: number, isStart: boolean): Point => {
    const isUpright = side === 'start' || side === 'end';
    const here = ends.flatMap((end, at) => [
      ...(end.from === node && end.out === side ? [{ at, isStart: true, other: ways[at]![0] ?? end.to }] : []),
      ...(end.to === node && end.into === side ? [{ at, isStart: false, other: ways[at]!.at(-1) ?? end.from }] : []),
    ]).toSorted((a, b) => (isUpright ? a.other.y - b.other.y : a.other.x - b.other.x) || a.at - b.at);
    const place = here.findIndex(one => one.at === index && one.isStart === isStart);
    const length = isUpright ? HEIGHT : WIDTH;
    const off = ((place + 1) / (here.length + 1) - 0.5) * length;
    const depth = inset(node.kind, side, off);
    return isUpright ? { x: side === 'start' ? node.x + depth : node.x + WIDTH - depth, y: node.y + HEIGHT / 2 + off } : { x: node.x + WIDTH / 2 + off, y: side === 'top' ? node.y : node.y + HEIGHT };
  };
  const drawn = ends.map(({ link, from, to, out, into }, index): PlacedLink => {
    const [start, end] = [portOf(from, out, index, true), portOf(to, into, index, false)];
    const [outWay, intoWay] = [outOf[out], outOf[into]];
    const neck = { x: end.x + intoWay.x * HEAD, y: end.y + intoWay.y * HEAD };
    /* A node that somebody moved has left the way that was planned around the others. */
    const via = from.at || to.at ? [] : ways[index]!.map(point => (direction === 'across' ? { x: point.x + WIDTH / 2, y: point.y } : { x: point.x, y: point.y + HEIGHT / 2 }));
    const side = { x: intoWay.y * 4, y: intoWay.x * 4 };
    return {
      ...link,
      key: `${link.from} ${link.to}`,
      path: curve(start, outWay, neck, intoWay, via, direction),
      head: `M${end.x} ${end.y}L${neck.x + side.x} ${neck.y + side.y}L${neck.x - side.x} ${neck.y - side.y}Z`,
      /* Near the start, where the lines of a decision have parted and none has met another. */
      middle: via[0] ? { x: (start.x + via[0].x - (direction === 'across' ? WIDTH / 2 : 0)) / 2, y: (start.y + via[0].y - (direction === 'down' ? HEIGHT / 2 : 0)) / 2 } : { x: (start.x + neck.x) / 2, y: (start.y + neck.y) / 2 },
    };
  });
  const far = [...placed, ...ways.flat().map(({ x, y }) => ({ x: x - WIDTH + LINE_ROOM, y: y - HEIGHT + LINE_ROOM }))];
  return { nodes: placed, links: drawn, width: Math.max(0, ...far.map(node => node.x)) + WIDTH + 2 * EDGE, height: Math.max(0, ...far.map(node => node.y)) + HEIGHT + 2 * EDGE };
};

/** The node that an arrow key goes to: the nearest one in that direction. */
export const nearest = (nodes: readonly PlacedNode[], id: string, way: Point): string | undefined => {
  const here = nodes.find(node => node.id === id)!;
  return nodes
    .filter(node => node !== here)
    .map(node => {
      const [x, y] = [node.x - here.x, node.y - here.y];
      const [ahead, aside] = way.x ? [x * way.x, Math.abs(y)] : [y * way.y, Math.abs(x)];
      return { id: node.id, ahead, far: ahead + 2 * aside };
    })
    .filter(one => one.ahead > 0)
    .toSorted((a, b) => a.far - b.far)[0]?.id;
};
