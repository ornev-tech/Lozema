import { expect, test } from 'vitest';
import { position } from './place';

const view = { width: 1000, height: 600 };
const menu = { width: 200, height: 100 };
const button = (left: number, top: number) => ({ left, right: left + 80, top, bottom: top + 32 });

test('a menu lines up with the start of its button, in both directions', () => {
  expect(position(button(400, 100), menu, view, 'block-end', false)).toEqual({ left: 400, top: 136 });
  expect(position(button(400, 100), menu, view, 'block-end', true)).toEqual({ left: 280, top: 136 });
});

test('it changes sides at the edges of the window', () => {
  expect(position(button(900, 100), menu, view, 'block-end', false).left).toBe(780);
  expect(position(button(20, 100), menu, view, 'block-end', true).left).toBe(20);
  expect(position(button(400, 540), menu, view, 'block-end', false).top).toBe(436);
  expect(position(button(400, 20), menu, view, 'block-start', false).top).toBe(56);
});

test('a submenu opens to the left in Arabic and turns around without room', () => {
  expect(position(button(400, 100), menu, view, 'inline-end', true)).toEqual({ left: 200, top: 96 });
  expect(position(button(400, 100), menu, view, 'inline-end', false).left).toBe(480);
  expect(position(button(100, 100), menu, view, 'inline-end', true).left).toBe(180);
  expect(position(button(900, 100), menu, view, 'inline-end', false).left).toBe(700);
});

test('something larger than the free room still starts inside the window', () => {
  expect(position(button(400, 300), { width: 2000, height: 900 }, view, 'block-end', true)).toEqual({ left: 8, top: 8 });
});
