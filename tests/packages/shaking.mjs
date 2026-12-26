/* How much of Lozema an application carries that uses only a part. The limits are in kilobytes after gzip, without React. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as esbuild from 'esbuild';

const CASES = [
  { name: 'one function of the core', code: "import { formatMoney } from '@lozema/core'; console.log(formatMoney(5, 'SAR', { language: 'ar' }));", most: 2.5 },
  { name: 'one button', code: "import { Button } from '@lozema/react'; console.log(Button);", most: 11 },
  { name: 'a form with five fields', code: "import { Button, DatePicker, ErrorSummary, Field, LozemaProvider, MoneyInput, NumberInput, Select, TextInput } from '@lozema/react'; console.log(Button, DatePicker, ErrorSummary, Field, LozemaProvider, MoneyInput, NumberInput, Select, TextInput);", most: 22 },
  { name: 'everything of the main file', code: "import * as all from '@lozema/react'; console.log(all);", most: 40 },
];

export async function measureShaking(place) {
  const lines = [];
  const sizes = [];
  for (const { name, code, most } of CASES) {
    const { outputFiles: [file] } = await esbuild.build({ stdin: { contents: code, resolveDir: place }, bundle: true, minify: true, format: 'esm', write: false, external: ['react', 'react-dom', 'react/jsx-runtime'] });
    const size = zlib.gzipSync(file.contents, { level: 9 }).length / 1024;
    if (size > most) throw new Error(`${name} needs ${size.toFixed(1)} KB, the limit is ${most} KB. Code that runs when a file is loaded cannot be left out`);
    sizes.push(size);
    lines.push(`${name}: ${size.toFixed(1)} KB`);
  }
  if (sizes[1] > sizes.at(-1) / 2) throw new Error('A single button brings more than half of the package along');
  const assets = path.join(place, 'dist/assets');
  const whole = kind => fs.readdirSync(assets).filter(file => file.endsWith(kind)).reduce((sum, file) => sum + zlib.gzipSync(fs.readFileSync(path.join(assets, file)), { level: 9 }).length, 0) / 1024;
  return [...lines, `the example application with React and the grid: ${whole('.js').toFixed(1)} KB of scripts, ${whole('.css').toFixed(1)} KB of styles`];
}
