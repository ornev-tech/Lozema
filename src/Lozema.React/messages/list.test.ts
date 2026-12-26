import { expect, test } from 'vitest';
import { fieldMessage, inOrder, type PageMessage } from './list';

const list: PageMessage[] = [
  { tone: 'info', message: 'note' }, { message: 'first', fieldId: 'Price' }, { tone: 'warning', message: 'low', fieldId: 'Price' }, { message: 'second' },
  /* The server says the same as the page. */
  { tone: 'danger', message: 'first', fieldId: 'Price' },
];

test('the worst come first, in the order they were given, and each once', () => {
  expect(inOrder(list).map(one => one.message)).toEqual(['first', 'second', 'low', 'note']);
  expect(inOrder([{ message: 'same' }, { message: 'same', id: 'line-2' }])).toHaveLength(2);
});

test('a field gets what is said about it', () => {
  expect(fieldMessage(list, 'Price')).toEqual({ error: 'first', warning: 'low' });
  expect(fieldMessage(list, 'Name')).toEqual({ error: undefined, warning: undefined });
});
