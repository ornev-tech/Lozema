import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { markFilm, wordFilm } from './film';

test('the shapes are those of the files in logo/, with the official red', () => {
  expect(() => execFileSync('node', [fileURLToPath(new URL('make.mjs', import.meta.url)), '--check'], { stdio: 'pipe' })).not.toThrow();
});

test('no film repeats, and each is short', () => {
  for (const film of [wordFilm, markFilm]) {
    expect(film.svg).not.toContain('repeat');
    expect(film.milliseconds).toBeLessThan(5000); // longer motion would need a pause button, WCAG 2.2.2
  }
});
