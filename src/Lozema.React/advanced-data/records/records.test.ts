import { expect, test } from 'vitest';
import { mentioned, mentionPieces, typedMention } from './mentions';
import { above, canOpen, nodeRows, rowByLetters, type TreeNode } from './nodes';

const people = [{ id: '1', name: 'Mona' }, { id: '2', name: 'Mona Ali' }, { id: '3', name: 'سامي' }];

test('an @ starts a name only at the start of a word', () => {
  expect(typedMention('@mo', 3)).toEqual({ from: 0, query: 'mo' });
  expect(typedMention('مرحبا @سا', 9)).toEqual({ from: 6, query: 'سا' });
  expect(typedMention('mail me@example', 15)).toBeNull();
  expect(typedMention('no name', 7)).toBeNull();
  expect(typedMention('@ then text', 11)).toBeNull();
  expect(typedMention('@one two three four', 19)).toBeNull();
  expect(typedMention('@mo and more', 3)).toEqual({ from: 0, query: 'mo' });
});

test('the longest name is the one that is meant, and each person counts once', () => {
  expect(mentioned('@Mona Ali and @Mona, @Mona Ali', people)).toEqual(['2', '1']);
  expect(mentioned('@Monaco x@Mona @سامية', people)).toEqual([]);
  expect(mentionPieces('hi @سامي!', people).map(piece => [piece.text, piece.person?.id])).toEqual([['hi ', undefined], ['@سامي', '3'], ['!', undefined]]);
});

const nodes: TreeNode[] = [{ id: 'a', text: 'أثاث', nodes: [{ id: 'b', text: 'Chairs' }, { id: 'c', text: 'Cups' }] }, { id: 'd', text: 'Lamps', more: true }];

test('rows follow what is open and what was loaded', () => {
  expect(nodeRows(nodes, new Set(), {}).map(row => row.node.id)).toEqual(['a', 'd']);
  expect(nodeRows(nodes, new Set(['a', 'd']), { d: [{ id: 'e', text: 'Desk lamps' }] }).map(({ node, level, parent }) => [node.id, level, parent])).toEqual([['a', 1, null], ['b', 2, 'a'], ['c', 2, 'a'], ['d', 1, null], ['e', 2, 'd']]);
  expect([canOpen(nodes[1]!, {}), canOpen(nodes[1]!, { d: [] })]).toEqual([true, false]);
  expect([above(nodes, 'c'), above(nodes, 'a'), above(nodes, 'x')]).toEqual([['a'], [], null]);
});

test('letters find the next row, also without the hamza', () => {
  const rows = nodeRows(nodes, new Set(['a']), {});
  expect(rowByLetters(rows, 1, 'c')?.node.id).toBe('c');
  expect(rowByLetters(rows, 2, 'c')?.node.id).toBe('b');
  expect(rowByLetters(rows, 2, 'cu')?.node.id).toBe('c');
  expect(rowByLetters(rows, 3, 'ا')?.node.id).toBe('a');
});
