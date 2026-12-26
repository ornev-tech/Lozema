import { describe, expect, test } from 'vitest';
import { HEIGHT, nearest, placeDiagram, WIDTH, type DiagramLink, type DiagramNode } from './layers';

const nodes = (...ids: string[]): DiagramNode[] => ids.map(id => ({ id, name: id }));
const links = (...pairs: string[]): DiagramLink[] => pairs.map(pair => ({ from: pair[0]!, to: pair[1]! }));
const at = (placed: ReturnType<typeof placeDiagram>, id: string) => placed.nodes.find(node => node.id === id)!;

describe('the places of a diagram', () => {
  test('each step stands after all that lead to it', () => {
    const placed = placeDiagram(nodes('a', 'b', 'c', 'd'), links('ab', 'ac', 'bd', 'cd', 'ad'), 'across');
    expect(at(placed, 'b').x).toBe(at(placed, 'c').x);
    expect(at(placed, 'a').x).toBeLessThan(at(placed, 'b').x);
    expect(at(placed, 'b').x).toBeLessThan(at(placed, 'd').x);
  });
  test('downwards the layers stand below each other', () => {
    const placed = placeDiagram(nodes('a', 'b', 'c'), links('ab', 'ac'), 'down');
    expect(at(placed, 'b').y).toBe(at(placed, 'c').y);
    expect(at(placed, 'b').y).toBeGreaterThanOrEqual(at(placed, 'a').y + HEIGHT);
    expect(Math.abs(at(placed, 'b').x - at(placed, 'c').x)).toBeGreaterThanOrEqual(WIDTH);
  });
  test('no two nodes overlap, also with circles and nodes alone', () => {
    const ids = [...'abcdefghij'];
    const placed = placeDiagram(nodes(...ids), links('ab', 'bc', 'ca', 'ad', 'de', 'ec', 'bf', 'fg', 'gb', 'ah'), 'across');
    for (const one of placed.nodes) for (const other of placed.nodes) {
      if (one !== other) expect(Math.abs(one.x - other.x) >= WIDTH || Math.abs(one.y - other.y) >= HEIGHT, `${one.id} ${other.id}`).toBe(true);
    }
    expect(Math.min(...placed.nodes.map(node => node.y))).toBeGreaterThanOrEqual(0);
  });
  test('a link over a layer goes around the node in it', () => {
    const placed = placeDiagram(nodes('a', 'b', 'c'), links('ab', 'bc', 'ac'), 'across');
    const middle = at(placed, 'b');
    const passes = placed.links.find(link => link.key === 'a c')!.path.match(/ ([\d.]+) ([\d.]+)C/)!;
    const y = Number(passes[2]);
    expect(y < middle.y || y > middle.y + HEIGHT).toBe(true);
  });
  test('what somebody placed stays there, and the rest keeps its place', () => {
    const all = nodes('a', 'b', 'c');
    const before = placeDiagram(all, links('ab', 'bc'), 'across');
    const after = placeDiagram([all[0]!, { ...all[1]!, at: { x: 400, y: 200 } }, all[2]!], links('ab', 'bc'), 'across');
    expect(at(after, 'b')).toMatchObject({ x: 400, y: 200 });
    expect(at(after, 'c')).toMatchObject({ x: at(before, 'c').x, y: at(before, 'c').y });
  });
  test('a long chain does not end the page, and an unknown end is named', () => {
    const many = Array.from({ length: 300 }, (_, n) => ({ id: `n${n}`, name: `${n}` }));
    expect(placeDiagram(many, many.slice(1).map((node, n) => ({ from: `n${n}`, to: node.id })), 'across').nodes.at(-1)!.x).toBe(299 * (WIDTH + 80));
    expect(() => placeDiagram(nodes('a'), links('ax'), 'across')).toThrow('"x"');
  });
  test('an arrow key goes to the nearest node on that side', () => {
    const placed = placeDiagram(nodes('a', 'b', 'c'), links('ab', 'ac'), 'across');
    const [upper, lower] = at(placed, 'b').y < at(placed, 'c').y ? ['b', 'c'] : ['c', 'b'];
    expect(nearest(placed.nodes, upper!, { x: 0, y: 1 })).toBe(lower);
    expect(nearest(placed.nodes, 'b', { x: -1, y: 0 })).toBe('a');
    expect(nearest(placed.nodes, 'a', { x: -1, y: 0 })).toBeUndefined();
  });
});
