import { expect, test } from 'vitest';
import { inOrder, moved, orderSaver } from './order';

test('one item moves, and new ones stay last until the order is saved', () => {
  expect(moved(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
  expect(moved(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
  const items = ['a', 'new', 'b'].map(id => ({ id }));
  expect(inOrder(items, ['b', 'a']).map(item => item.id)).toEqual(['b', 'a', 'new']);
  expect(inOrder(items, null)).toBe(items);
});

test('while one order is saved only the newest of the others follows it', async () => {
  const saved: string[] = [];
  const done: boolean[] = [];
  let release = () => {};
  const save = orderSaver(async ids => {
    saved.push(ids.join(''));
    await new Promise<void>(go => { release = go; });
  }, isSaved => done.push(isSaved));
  const all = [save(['a']), save(['b']), save(['c'])];
  release();
  await Promise.resolve();
  await new Promise(go => setTimeout(go));
  release();
  await Promise.all(all);
  expect([saved, done]).toEqual([['a', 'c'], [true]]);
});

test('after a failure nothing more is sent, and the next order starts anew', async () => {
  const saved: string[] = [];
  const done: boolean[] = [];
  const save = orderSaver(async ids => {
    saved.push(ids.join(''));
    if (saved.length === 1) throw new Error('offline');
  }, isSaved => done.push(isSaved));
  await Promise.all([save(['a']), save(['b'])]);
  await save(['c']);
  expect([saved, done]).toEqual([['a', 'c'], [false, true]]);
});
