import { expect, test } from 'vitest';
import { added, moved, resized, standardOf, toStore, without, type Board, type PartKey } from './board.ts';

const ALL: PartKey[] = ['sales', 'orders', 'average', 'chart', 'latest', 'status', 'progress', 'categories', 'restock', 'enough', 'activity'];
const keys = (board: Board) => board.map(part => part.Key).join(' ');

test('the standard dashboard holds only what the person may see', () => {
  expect(keys(standardOf(ALL))).toBe('sales orders average chart latest categories restock');
  expect(keys(standardOf(['restock', 'activity']))).toBe('restock');
});

test('a part moves to a place, and the others keep their order', () => {
  const board = standardOf(ALL);
  expect(keys(moved(board, 'restock', 0))).toBe('restock sales orders average chart latest categories');
  expect(keys(moved(board, 'sales', 1))).toBe('orders sales average chart latest categories restock');
  expect(keys(moved(board, 'sales', 6))).toBe('orders average chart latest categories restock sales');
  expect(moved(board, 'activity', 0)).toBe(board);
});

test('the standard dashboard is stored as none, and any difference is stored', () => {
  const board = standardOf(ALL);
  expect(toStore(moved(moved(board, 'sales', 3), 'sales', 0), ALL)).toBeNull();
  expect(toStore(without(board, 'chart'), ALL)).toHaveLength(6);
  expect(toStore(resized(board, 'chart', 2), ALL)?.find(part => part.Key === 'chart')?.Size).toBe(2);
  expect(toStore(added(board, 'activity'), ALL)?.at(-1)).toEqual({ Key: 'activity', Size: 2 });
});
