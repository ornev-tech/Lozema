import { expect, test } from 'vitest';
import { moveItem, moveTo, spotsOf } from './places';

const card = (id: string, column: string, lane = '') => ({ id, column, lane });
const cards = [card('a', 'new'), card('b', 'new'), card('c', 'done'), card('d', 'new')];
const spots = spotsOf(cards);
const to = (column: string, index: number, lane = '') => ({ column, lane, index });

test('the cards of a place keep the order of the list', () => {
  expect(spots.at(to('new', 0))).toEqual(['a', 'b', 'd']);
  expect([spots.of('d'), spots.of('nobody'), spots.at(to('other', 0))]).toEqual([to('new', 2), null, []]);
});

test('names with any signs are places of their own', () => {
  const odd = spotsOf([card('a', 'x|y', 'z'), card('b', 'x', 'y|z'), card('c', '__proto__')]);
  expect([odd.at(to('x|y', 0, 'z')), odd.at(to('x', 0, 'y|z')), odd.at(to('__proto__', 0))]).toEqual([['a'], ['b'], ['c']]);
});

test('a move names both neighbours in the new place', () => {
  expect(moveTo(spots, 'c', to('new', 1))).toMatchObject({ after: 'a', before: 'b' });
  expect(moveTo(spots, 'a', to('new', 2))).toMatchObject({ from: to('new', 0), to: to('new', 2), after: 'd', before: null });
  expect(moveTo(spots, 'c', to('new', 99))).toMatchObject({ to: to('new', 3), after: 'd', before: null });
  expect(moveTo(spots, 'c', to('empty', 5))).toMatchObject({ to: to('empty', 0), after: null, before: null });
});

test('a card that stays where it is makes no move', () => {
  expect([moveTo(spots, 'b', to('new', 1)), moveTo(spots, 'nobody', to('new', 0))]).toEqual([null, null]);
});

test('the list after a move has the card in its place, and the list before it is untouched', () => {
  const change = (one: (typeof cards)[number], move: { to: { column: string } }) => ({ ...one, column: move.to.column });
  const after = (id: string, column: string, index: number) => spotsOf(moveItem(cards, moveTo(spots, id, to(column, index))!, one => one.id, change));
  expect(after('c', 'new', 1).at(to('new', 0))).toEqual(['a', 'c', 'b', 'd']);
  expect(after('a', 'new', 2).at(to('new', 0))).toEqual(['b', 'd', 'a']);
  expect(after('d', 'done', 1).at(to('done', 0))).toEqual(['c', 'd']);
  expect(after('a', 'empty', 0).at(to('empty', 0))).toEqual(['a']);
  expect(cards.map(one => one.column)).toEqual(['new', 'new', 'done', 'new']);
});
