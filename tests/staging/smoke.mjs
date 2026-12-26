/* Starts the published admin application the way a staging server does: its own empty database, the Staging settings and
   a proxy that ends HTTPS. Then it asks for real answers.
   LOZEMA_TEST_DATABASE=<connection of a user who may create databases> node tests/staging/smoke.mjs <published folder> [commit]
   The test database is removed at the end. */
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const [, , folder, commit] = process.argv;
const server = process.env.LOZEMA_TEST_DATABASE;
if (!folder || !server) throw new Error('Use: LOZEMA_TEST_DATABASE=... node tests/staging/smoke.mjs <published folder> [commit]');

const parts = Object.fromEntries(server.split(';').filter(Boolean).map(p => p.split(/=(.*)/s).map(x => x.trim())));
const database = `lozema_smoke_${crypto.randomBytes(6).toString('hex')}`;
const sql = text => {
  const r = spawnSync('psql', ['-v', 'ON_ERROR_STOP=1', '-h', parts.Host, '-p', parts.Port ?? '5432', '-U', parts.Username, '-d', parts.Database, '-c', text], { env: { ...process.env, PGPASSWORD: parts.Password }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`psql: ${r.stderr}`);
};
const freePort = () => new Promise(resolve => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });

const port = await freePort();
const env = {
  ...process.env,
  ASPNETCORE_ENVIRONMENT: 'Staging',
  ASPNETCORE_URLS: `http://127.0.0.1:${port}`,
  // Without the port the application cannot send a plain request on to HTTPS.
  ASPNETCORE_HTTPS_PORT: '443',
  Lozema_UseForwardedHeaders: 'true',
  Lozema_Data__Default__ConnectionString: `Host=${parts.Host};Port=${parts.Port ?? 5432};Database=${database};Username=${parts.Username};Password=${parts.Password}`,
};
const program = path.resolve(folder, 'Lozema.Admin');
const command = (...args) => spawnSync(program, args, { cwd: folder, env, encoding: 'utf8', timeout: 60_000 });
const ask = (url, options = {}) => fetch(`http://127.0.0.1:${port}${url}`, { redirect: 'manual', ...options, headers: { 'x-forwarded-proto': 'https', ...options.headers } });

let failed = 0;
const check = (name, good, detail = '') => { if (!good) failed++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${good ? '' : ` ${detail}`}`); };
let app;
sql(`CREATE DATABASE ${database}`);
try {
  const early = command();
  check('refuses to start on a database without tables', early.status !== 0, `exit ${early.status}`);
  const migrate = command('migrate');
  check('migrate brings an empty database up to date', migrate.status === 0, migrate.stderr);
  const admin = command('create-admin', 'smoke-admin');
  check('the first administrator gets a generated password', admin.status === 0 && /shown only this once/.test(admin.stdout), admin.stderr);
  check('a second first administrator is refused', command('create-admin', 'other').status === 1);

  let log = '';
  app = spawn(program, [], { cwd: folder, env });
  for (const s of [app.stdout, app.stderr]) s.on('data', d => { log += d; });
  let ready;
  for (let i = 0; i < 60 && ready?.status !== 200 && app.exitCode === null; i++) {
    ready = await ask('/health/ready').catch(() => null);
    if (ready?.status !== 200) await new Promise(r => { setTimeout(r, 500); });
  }
  check('answers as ready, database included', ready?.status === 200, log.slice(-600));

  const page = await ask('/account/sign-in');
  const html = await page.text();
  check('the sign-in page is Arabic, right to left, in Haly Blue', page.status === 200 && /<html lang="ar" dir="rtl"[^>]*data-lz-theme="azure-accessible"/.test(html), `status ${page.status}`);
  if (commit) check('the page shows the commit it was built from', html.includes(commit.slice(0, 12)), html.match(/<footer[\s\S]*?<\/footer>/)?.[0]);
  const style = await ask('/_content/Lozema/lozema-core.css');
  check('the shared design is delivered', style.status === 200 && (await style.text()).includes('--lozema-'), `status ${style.status}`);
  const home = await ask('/');
  check('a visitor is sent to sign in', home.status === 302 && home.headers.get('location').includes('/account/sign-in'), `status ${home.status}`);
  for (const [name, address, sign] of [['component library', '/library/ar/index.html', 'مكتبة مكونات لوزيما'], ['theme editor', '/library/en/theme-editor.html', 'data-theme-editor']]) {
    const answer = await ask(address);
    check(`the ${name} is delivered`, answer.status === 200 && (await answer.text()).includes(sign), `status ${answer.status}`);
  }
  /* The library says itself which script it needs. The name changes with the content, so a browser may keep it. */
  const part = await (await ask('/library/ar/Button.html')).text();
  const script = await ask(`/library/${part.match(/assets\/part-Button-[A-Z0-9]{8}\.js/)?.[0]}`, { headers: { 'accept-encoding': 'gzip' } });
  check('the scripts of the library are sent compressed and kept by the browser', script.status === 200 && script.headers.get('content-encoding') === 'gzip' && script.headers.get('cache-control')?.includes('immutable'), `status ${script.status}, ${script.headers.get('content-encoding')}, ${script.headers.get('cache-control')}`);
  const plain = await fetch(`http://127.0.0.1:${port}/account/sign-in`, { redirect: 'manual' });
  check('a request without HTTPS is sent on to HTTPS', plain.status === 307 && plain.headers.get('location').startsWith('https://'), `status ${plain.status}`);

  // The account of deploy/staging/quick-sign-in.sh, when the package has it.
  const signIn = async (username, password) => {
    const form = await ask('/account/sign-in');
    const token = (await form.text()).match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/)[1];
    const cookie = form.headers.getSetCookie().map(one => one.split(';')[0]).join('; ');
    return ask('/account/sign-in', { method: 'POST', headers: { cookie }, body: new URLSearchParams({ username, password, returnUrl: '/', __RequestVerificationToken: token }) });
  };
  const quickFile = path.join(folder, 'quick-sign-in.json');
  const quick = fs.existsSync(quickFile) ? JSON.parse(fs.readFileSync(quickFile, 'utf8')) : null;
  if (process.argv.includes('--quick')) check('the package has the quick sign-in', quick !== null);
  if (quick) {
    const inside = await signIn(quick.username, quick.password);
    check('the quick sign-in opens staging', inside.status === 302 && inside.headers.getSetCookie().some(one => one.startsWith('__Host-lozema-session=')), `status ${inside.status}`);
    const wrong = await signIn(quick.username, `${quick.password}x`);
    check('another password is still refused', wrong.status === 401, `status ${wrong.status}`);
  }

  // The same package on a server that is open to everyone must not show the library.
  app.kill('SIGTERM');
  await new Promise(r => { app.once('exit', r); });
  app = spawn(program, [], { cwd: folder, env: { ...env, ASPNETCORE_ENVIRONMENT: 'Production' } });
  let open;
  for (let i = 0; i < 60 && open?.status !== 200 && app.exitCode === null; i++) {
    open = await ask('/health/ready').catch(() => null);
    if (open?.status !== 200) await new Promise(r => { setTimeout(r, 500); });
  }
  const hidden = await ask('/library/ar/index.html');
  check('production does not show the component library', open?.status === 200 && hidden.status === 404, `status ${hidden.status}`);
  if (quick) {
    const refused = await signIn(quick.username, quick.password);
    check('production refuses the quick sign-in, with the same package and database', refused.status === 401, `status ${refused.status}`);
  }
} finally {
  if (app && app.exitCode === null) { app.kill('SIGTERM'); await new Promise(r => { app.once('exit', r); }); }
  sql(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
}
console.log(`staging package: ${failed} failed`);
process.exit(failed ? 1 : 0);
