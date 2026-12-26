import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Every file git knows or would add, so ignored output is never checked. Paths use "/". */
export const listFiles = () =>
  execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, maxBuffer: 1 << 26 })
    .toString()
    .split('\0')
    .filter(f => f && fs.existsSync(path.join(ROOT, f)));

export const readFile = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
