import { expect, test } from 'vitest';
import { Changes } from './changes.ts';

const idOf = (item: Record<string, unknown>) => item['id'];

test('a value that is typed back is no change, and undo goes step by step', () => {
  const item = { id: 1, price: 10, name: 'Desk' };
  const changes = new Changes();
  changes.put(1, item, 'price', 12);
  changes.put(1, item, 'name', 'Table');
  expect([changes.count, item.price, changes.list()[0]!.values]).toEqual([2, 12, { price: 12, name: 'Table' }]);
  changes.put(1, item, 'price', 10);
  expect(changes.count).toBe(1);
  changes.undo(() => item);
  expect([item.price, changes.has(1, 'price')]).toEqual([12, true]);
  changes.undo(() => item);
  changes.undo(() => item);
  expect([changes.count, changes.canUndo, item]).toEqual([0, false, { id: 1, price: 10, name: 'Desk' }]);
});

test('changes are put into rows that come anew, and discard gives the newest saved value', () => {
  const changes = new Changes();
  changes.put(1, { id: 1, price: 10 }, 'price', 12);
  const fresh = { id: 1, price: 11 };
  expect(changes.apply([fresh, { id: 2, price: 5 }], idOf)).toBe(true);
  expect(fresh.price).toBe(12);
  changes.discard();
  expect([fresh.price, changes.count]).toEqual([11, 0]);
});

test('what was changed again while it was saved stays unsaved', () => {
  const item = { id: 1, price: 10, name: 'Desk' };
  const changes = new Changes();
  changes.put(1, item, 'price', 12);
  changes.put(1, item, 'name', 'Table');
  const sent = changes.list();
  changes.put(1, item, 'price', 13);
  changes.saved(sent);
  expect(changes.list()[0]!.values).toEqual({ price: 13 });
  changes.discard();
  expect(item).toEqual({ id: 1, price: 12, name: 'Table' });
});
