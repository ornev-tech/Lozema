import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import { isChromium } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';

/** What every test of the application gets from `inject('app')`. */
export interface RunningApp {
  url: string;
  password: string;
  /** The packages of the example module: signed by a publisher that the application trusts, and by a stranger. */
  modules: { trusted: string; guest: string; quiet: string; newer: string; stranger: string };
  /** How the publisher of the guest manages this installation: the file that the application asks for, and the key that signs it. */
  management: { file: string; key: string; installation: string };
  /** The file with everything that the application wrote, for a test that fails and nobody knows why. */
  log: string;
  /** The file with every usage report that arrived. */
  reports: string;
  /** Where the database is, for `sql` in `app.ts`. */
  database: { host: string; port: string; user: string; password: string; name: string };
}
declare module 'vitest' {
  interface ProvidedContext { app: RunningApp }
}

const freePort = () => new Promise<number>(resolve => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address() as net.AddressInfo;
    s.close(() => resolve(port));
  });
});

/* Safari and Firefox keep the cookies of a sign-in only on a secure address, so there stands what stands before the application on a server: a proxy that ends HTTPS. */
async function secure(to: number): Promise<https.Server> {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'lozema-key-'));
  try {
    const [key, cert] = ['key.pem', 'cert.pem'].map(name => path.join(folder, name)) as [string, string];
    const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', key, '-out', cert], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`openssl: ${r.error?.message ?? r.stderr}`);
    const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (request, response) => {
      const passed = http.request({ host: '127.0.0.1', port: to, method: request.method, path: request.url, headers: { ...request.headers, 'x-forwarded-proto': 'https' } }, answer => {
        response.writeHead(answer.statusCode!, answer.headers);
        answer.pipe(response);
      });
      passed.on('error', () => { response.destroy(); });
      request.pipe(passed);
    });
    await new Promise<void>(resolve => { server.listen(0, 'localhost', resolve); });
    return server;
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
}

/* Runs once before all tests: the published application, a new database, the invented data, and two administrators, because the
   language stays with the person. The database is removed at the end. */
export default async function start(project: TestProject) {
  const folder = path.resolve(process.env['LOZEMA_APP'] ?? path.join(ROOT, 'artifacts/staging'));
  const given = process.env['LOZEMA_TEST_DATABASE'];
  if (!given) throw new Error('LOZEMA_TEST_DATABASE is missing, see docs/development/README.md');
  if (!fs.existsSync(path.join(folder, 'Lozema.Admin'))) throw new Error(`${folder} holds no published application. Run: dotnet publish examples/Lozema.Admin -c Release -o artifacts/staging`);
  const parts = Object.fromEntries(given.split(';').filter(Boolean).map(p => p.split(/=(.*)/s).map(x => x.trim())));
  const database = { host: parts['Host'] ?? 'localhost', port: parts['Port'] ?? '5432', user: parts['Username'] ?? '', password: parts['Password'] ?? '', name: `lozema_app_${crypto.randomBytes(6).toString('hex')}` };
  const psql = (name: string, text: string) => {
    const r = spawnSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-h', database.host, '-p', database.port, '-U', database.user, '-d', name, '-c', text], { env: { ...process.env, PGPASSWORD: database.password }, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`psql: ${r.error?.message ?? r.stderr}`);
  };

  /* Made as somebody outside this repository would make them, with the command and keys of their own. */
  const made = fs.mkdtempSync(path.join(os.tmpdir(), 'lozema-modules-'));
  const tool = (...args: string[]) => {
    const r = spawnSync('dotnet', ['run', '--project', path.join(ROOT, 'src/Lozema.Modules.Cli'), '-c', 'Release', '--no-build', '--', ...args], { cwd: made, encoding: 'utf8', timeout: 120_000 });
    if (r.status !== 0) throw new Error(`lozema-module ${args[0]}: ${r.stderr}${r.stdout}`);
  };
  const packed = (who: string) => {
    tool('keys', who);
    tool('pack', path.join(ROOT, 'examples/modules/Announcements'), '--key', `${who}.private.pem`, '--out', who);
    return path.join(made, who, 'example.announcements-1.0.0.lzmod');
  };
  /* The next version of the example: its folder with one more change of the tables, at a place from where its project finds the kit. */
  const newer = path.join(ROOT, 'artifacts/app-tests/Announcements/src');
  fs.rmSync(path.dirname(newer), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'examples/modules/Announcements/src'), newer, { recursive: true, filter: file => !/[\\/](?:bin|obj)$/.test(file) });
  const manifest = path.join(newer, 'module.json');
  fs.writeFileSync(manifest, fs.readFileSync(manifest, 'utf8').replace(/"version": "1\.0\.0"/, '"version": "1.1.0"'));
  fs.writeFileSync(path.join(newer, 'migrations/0003_color.up.sql'), "ALTER TABLE announcements ADD COLUMN color text NOT NULL DEFAULT 'red';\n");
  fs.writeFileSync(path.join(newer, 'migrations/0003_color.down.sql'), 'ALTER TABLE announcements DROP COLUMN color;\n');
  fs.writeFileSync(path.join(newer, 'CHANGELOG.md'), '# Changes\n\n## 1.1.0\n\n- A color for each announcement\n\n## 1.0.0\n\n- The first version\n');
  fs.writeFileSync(path.join(newer, 'CHANGELOG.ar.md'), '# التغييرات\n\n## 1.1.0\n\n- لون لكل إعلان\n\n## 1.0.0\n\n- الإصدار الأول\n');
  const trusted = packed('trusted');
  tool('pack', newer, '--key', 'trusted.private.pem', '--out', 'trusted');
  /* The same module from somebody whom this server does not trust: it runs in a process of its own, and its pages in a closed frame. */
  const guest = path.join(ROOT, 'artifacts/app-tests/Guest/src');
  fs.rmSync(path.dirname(guest), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'examples/modules/Announcements/src'), guest, { recursive: true, filter: file => !/[\\/](?:bin|obj)$/.test(file) });
  fs.writeFileSync(path.join(guest, 'module.json'), fs.readFileSync(path.join(guest, 'module.json'), 'utf8').replace('"example.announcements"', '"guest.announcements"')
    .replace(/"access": \{/, '"access": {\n    "network": [{ "host": "news.example.com", "reason": { "ar": "عناوين الأخبار", "en": "Headlines" } }],'));
  tool('keys', 'guest');
  tool('pack', guest, '--key', 'guest.private.pem', '--out', 'guest');
  /* And one that asks for nothing at all, as every new module does. */
  const quiet = path.join(ROOT, 'artifacts/app-tests/Quiet/src');
  fs.rmSync(path.dirname(quiet), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'examples/modules/Announcements/src'), quiet, { recursive: true, filter: file => !/[\\/](?:bin|obj)$/.test(file) });
  const alone = path.join(quiet, 'module.json');
  fs.writeFileSync(alone, fs.readFileSync(alone, 'utf8').replace('"example.announcements"', '"guest.quiet"').replace(/ {2}"access": \{[^}]*\},\n/, ''));
  const source = path.join(quiet, 'AnnouncementsModule.cs');
  fs.writeFileSync(source, fs.readFileSync(source, 'utf8').replace(/\n\s*\.On\("core\/sales\.order\/update", OrderChangedAsync\)/, ''));
  tool('pack', quiet, '--key', 'guest.private.pem', '--out', 'guest');
  const modules = { trusted, guest: path.join(made, 'guest/guest.announcements-1.0.0.lzmod'), quiet: path.join(made, 'guest/guest.quiet-1.0.0.lzmod'), newer: trusted.replace('1.0.0', '1.1.0'), stranger: packed('stranger') };

  const management = { file: path.join(made, 'configuration.json'), key: fs.readFileSync(path.join(made, 'guest.private.pem'), 'utf8'), installation: 'the-installation-of-the-tests' };
  /* It also takes the usage reports, as a receiver would. */
  const reports = path.join(made, 'reports.txt');
  fs.writeFileSync(reports, '');
  const publisher = http.createServer((request, answer) => {
    if (request.method === 'POST' && request.url === '/reports') {
      request.setEncoding('utf8').on('data', (part: string) => { fs.appendFileSync(reports, part); }).on('end', () => { answer.writeHead(204).end(); });
      return;
    }
    const isThere = request.url === `/${management.installation}` && fs.existsSync(management.file);
    answer.writeHead(isThere ? 200 : 404).end(isThere ? fs.readFileSync(management.file) : '');
  });
  await new Promise<void>(resolve => { publisher.listen(0, '127.0.0.1', resolve); });

  const port = await freePort();
  const password = `App-${crypto.randomBytes(9).toString('hex')}-7`;
  const env = {
    ...process.env,
    ASPNETCORE_ENVIRONMENT: 'Staging',
    ASPNETCORE_URLS: `http://127.0.0.1:${port}`,
    ASPNETCORE_HTTPS_PORT: '443',
    Lozema_Modules__TrustedPublishers__Example: fs.readFileSync(path.join(made, 'trusted.public.pem'), 'utf8'),
    Lozema_Modules__IsolatedPublishers__Guest: fs.readFileSync(path.join(made, 'guest.public.pem'), 'utf8'),
    Lozema_Management__Publishers__Guest__Installation: management.installation,
    Lozema_Management__Publishers__Guest__Key: fs.readFileSync(path.join(made, 'guest.public.pem'), 'utf8'),
    Lozema_Management__Publishers__Guest__Address: `http://127.0.0.1:${(publisher.address() as net.AddressInfo).port}/{installation}`,
    Lozema_UsageReport__Address: `http://127.0.0.1:${(publisher.address() as net.AddressInfo).port}/reports`,
    /* All tests sign in from one address. AccountTests tries the limit. */
    Lozema_AccountRateLimit__Enabled: 'false',
    Lozema_UseForwardedHeaders: 'true',
    Lozema_Database__AllowDemoData: 'true',
    Lozema_AdminPassword: password,
    Lozema_DemoPassword: password,
    Lozema_Data__Default__ConnectionString: `Host=${database.host};Port=${database.port};Database=${database.name};Username=${database.user};Password=${database.password}`,
  };
  const program = path.join(folder, 'Lozema.Admin');
  const command = (...args: string[]) => {
    const r = spawnSync(program, args, { cwd: folder, env, encoding: 'utf8', timeout: 120_000 });
    if (r.status !== 0) throw new Error(`${args[0]}: ${r.stderr}${r.stdout}`);
  };

  let app: ChildProcess | undefined;
  let proxy: https.Server | undefined;
  const stop = async () => {
    proxy?.closeAllConnections();
    proxy?.close();
    if (app && app.exitCode === null) {
      const ended = new Promise(resolve => { app!.once('exit', resolve); });
      app.kill('SIGTERM');
      await ended;
    }
    publisher.close();
    fs.rmSync(made, { recursive: true, force: true });
    psql(parts['Database'] ?? 'postgres', `DROP DATABASE IF EXISTS ${database.name} WITH (FORCE)`);
  };
  psql(parts['Database'] ?? 'postgres', `CREATE DATABASE ${database.name}`);
  try {
    command('migrate');
    command('create-admin', 'app-ar');
    command('demo-data');
    psql(database.name, `
      INSERT INTO "Users" ("Username", "NormalizedUsername", "Language", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive")
      SELECT 'app-en', replace("NormalizedUsername", 'AR', 'EN'), 'en', 'Test Administrator', "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive" FROM "Users" WHERE "Username" = 'app-ar';
      INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT n."UserId", r."RoleId" FROM "Users" n, "Users" o JOIN "UserRoles" r ON r."UserId" = o."UserId" WHERE n."Username" = 'app-en' AND o."Username" = 'app-ar'`);
    let log = '';
    const written = path.join(made, 'application.log');
    fs.writeFileSync(written, '');
    app = spawn(program, [], { cwd: folder, env });
    for (const s of [app.stdout, app.stderr]) s?.on('data', (d: Buffer) => { log = (log + d.toString()).slice(-4000); fs.appendFileSync(written, d); });
    const url = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let i = 0; i < 120 && !ready && app.exitCode === null; i++) {
      ready = await fetch(`${url}/health/ready`, { headers: { 'x-forwarded-proto': 'https' }, redirect: 'manual' }).then(r => r.status === 200, () => false);
      if (!ready) await new Promise(r => { setTimeout(r, 250); });
    }
    if (!ready) throw new Error(`The application does not answer: ${log}`);
    if (!isChromium) proxy = await secure(port);
    project.provide('app', { url: proxy ? `https://localhost:${(proxy.address() as net.AddressInfo).port}` : url, password, modules, management, reports, log: written, database });
  } catch (error) {
    await stop();
    throw error;
  }
  return stop;
}
