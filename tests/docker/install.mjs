/* Installs Lozema with deploy/docker/install.sh as somebody does on a new computer, a second time as an update, and then with HTTPS: node tests/docker/install.mjs
   It needs Docker, and it stops when Lozema is installed there already, because at the end it removes everything that it made. */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const docker = (...given) => execFileSync('docker', given, { encoding: 'utf8' }).trim();
if (docker('volume', 'ls', '--quiet', '--filter', 'name=lozema_')) throw new Error('Lozema is installed here with Docker. This test would remove it.');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'lozema-docker-'));
/* The test asks on localhost only. The machines of GitHub have a program of their own on port 443 of another local address, so Docker could not take the port on all of them. */
const override = path.join(folder, 'compose.override.yaml');
fs.writeFileSync(override, 'services:\n  web:\n    ports: !override ["127.0.0.1:80:80", "127.0.0.1:443:443"]\n');
if (process.env['LOZEMA_COMPOSE_OVERRIDE']) fs.copyFileSync(process.env['LOZEMA_COMPOSE_OVERRIDE'], override);
const expect = (what, isTrue) => {
  if (!isTrue) throw new Error(`docker: ${what}`);
  console.log(`docker: ${what}`);
};
function install(...given) {
  const { status, stdout, stderr } = spawnSync('sh', [path.join(ROOT, 'deploy/docker/install.sh'), '--source', ROOT, '--folder', folder, ...given], { encoding: 'utf8' });
  if (status !== 0) throw new Error(`The installation ended with ${status}\n${stdout.slice(-3000)}\n${stderr.slice(-5000)}`);
  return stdout;
}
const people = () => docker('compose', '--project-directory', folder, 'exec', '-T', 'database', 'psql', '-U', 'postgres', '-d', 'lozema', '-Atc', 'SELECT count(*) FROM "Users"');
const secure = url => new Promise((resolve, reject) => { https.get(url, { rejectUnauthorized: false }, answer => { answer.resume(); resolve(answer); }).on('error', reject); });

try {
  const first = install('--port', '5071');
  expect('the first run prints the password of the administrator', /Administrator admin created\. Password, shown only this once: \S+/.test(first) && first.includes('http://localhost:5071'));
  const page = await fetch('http://localhost:5071/account/sign-in');
  expect('the sign-in page opens in Arabic', page.status === 200 && (await page.text()).includes('dir="rtl"'));
  expect('its settings are for this person only', (fs.statSync(path.join(folder, '.env')).mode & 0o077) === 0);
  const before = Number(people());

  const second = install('--demo');
  expect('the second run keeps the administrator and the port', !second.includes('Administrator') && second.includes('http://localhost:5071'));
  expect('and adds invented people', Number(people()) >= before + 500);

  install('--domain', 'localhost');
  /* The certificate is made after the start, so the first answers may fail. */
  let answer;
  for (let tries = 0; !answer && tries < 60; tries++) {
    answer = await secure('https://localhost/account/sign-in').catch(() => undefined);
    if (!answer) await new Promise(resolve => { setTimeout(resolve, 500); });
  }
  expect('with a domain it answers over HTTPS and believes the web server in front of it', answer?.statusCode === 200);
  const plain = await fetch('http://localhost/account/sign-in', { redirect: 'manual' });
  expect('and sends everybody else there', plain.status === 308 && plain.headers.get('location')?.startsWith('https://localhost'));
} catch (error) {
  /* A port that another program holds is not to be seen in Docker's own message. */
  console.error(spawnSync('sudo', ['-n', 'ss', '-Hltnp'], { encoding: 'utf8' }).stdout ?? '', docker('ps', '--all'));
  throw error;
} finally {
  spawnSync('docker', ['compose', '--project-directory', folder, '--profile', 'domain', 'down', '--volumes'], { stdio: 'ignore' });
  fs.rmSync(folder, { recursive: true, force: true });
}
