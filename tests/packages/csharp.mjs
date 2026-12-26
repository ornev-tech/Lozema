/* Takes the application out of docs/guides/en/csharp.md, starts it in an empty folder outside the repository and asks for both languages.
   node tests/packages/csharp.mjs   after `pnpm build --web`. Not while `dotnet build` runs. */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { codeOf, readMarkdown } from '../../docs/library/site/guides/guides.mjs';
import { ROOT } from '../lib/source-files.mjs';

const PROJECT = path.join(ROOT, 'src/Lozema.AspNetCore/Lozema.AspNetCore.csproj');
const place = fs.mkdtempSync(path.join(os.tmpdir(), 'lozema-csharp-'));
const run = async (...args) => {
  try {
    await promisify(execFile)('dotnet', args, { cwd: place, maxBuffer: 1 << 26, timeout: 240_000 });
  } catch (error) {
    throw new Error(`dotnet ${args.join(' ')}\n${error.stdout}\n${error.stderr}`, { cause: error });
  }
};
const expect = (is, what) => { if (!is) throw new Error(`The application of the guide: ${what}`); };

let server;
try {
  const program = codeOf(readMarkdown('en', 'csharp')).find(one => one.lang === 'csharp').text;
  /* The same .NET as the repository. A machine can have a newer one too, and outside the repository that would be taken. */
  fs.copyFileSync(path.join(ROOT, 'global.json'), path.join(place, 'global.json'));
  await run('new', 'web', '--name', 'MyApp', '--output', '.', '--no-restore');
  fs.writeFileSync(path.join(place, 'Program.cs'), program);
  await run('add', 'MyApp.csproj', 'reference', PROJECT);
  await run('build', '-c', 'Release', '-warnaserror', '-o', 'out');

  /* Port 0: the system chooses a free one and the server says which. */
  server = spawn('dotnet', ['out/MyApp.dll', '--urls', 'http://127.0.0.1:0'], { cwd: place, env: { ...process.env, ASPNETCORE_ENVIRONMENT: 'Development' } });
  let said = '';
  const url = await new Promise((resolve, reject) => {
    const late = setTimeout(() => reject(new Error(`It did not start in 30 s:\n${said}`)), 30_000);
    for (const stream of [server.stdout, server.stderr]) stream.on('data', part => {
      said += part;
      const found = /Now listening on: (http:\S+)/.exec(said);
      if (found) { clearTimeout(late); resolve(found[1]); }
    });
    server.on('exit', code => { clearTimeout(late); reject(new Error(`It ended with ${code}:\n${said}`)); });
  });

  const arabic = await fetch(url);
  const first = await arabic.text();
  expect(first.includes('lang="ar" dir="rtl" data-lz-theme="azure-accessible"') && first.includes('مرحبًا'), `it does not start in Arabic:\n${first}`);
  expect(first.includes('<svg'), 'the icon is missing');
  expect(arabic.headers.get('content-security-policy'), 'it sends no content security policy');
  const chosen = await fetch(`${url}/language/en`, { method: 'POST', redirect: 'manual' });
  const cookie = chosen.headers.getSetCookie().map(one => one.split(';')[0]).join('; ');
  const second = await (await fetch(url, { headers: { cookie } })).text();
  expect(second.includes('lang="en" dir="ltr"') && second.includes('Welcome'), `it does not change to English:\n${second}`);
  const styles = await fetch(`${url}/_content/Lozema/lozema-core.css`);
  expect(styles.ok && (await styles.text()).includes('--lozema-'), `the styles answer ${styles.status}`);
  console.log('csharp: the application of the guide builds outside the repository and answers in Arabic and English');
} finally {
  server?.removeAllListeners('exit').kill();
  fs.rmSync(place, { recursive: true, force: true });
}
