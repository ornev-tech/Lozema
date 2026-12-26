/* Decides before any page is opened what of staging can be looked at in this run. The two jobs that look are skipped for the rest, so GitHub shows them
   as skipped and never as passed, and the reason stands on the summary of the run.
   STAGING_URL, STAGING_WEB_USER, STAGING_WEB_PASSWORD, STAGING_QUICK_PASSWORD as in pages.mjs
   node tests/staging/ready.mjs <commit> | --self-test */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APPLICATION, LIBRARY, report } from './report.mjs';

const HELP = 'See docs/development/staging.md.';

/** What can be looked at. `answer` is what the sign-in page gave with the password of the server: its status and its text. */
export function decide({ user, password, quick }, answer, commit) {
  const all = (state, why) => ({ library: false, application: false, lines: [LIBRARY, APPLICATION].map(what => [what, state, why]) });
  if (!user || !password) return all('NOT VERIFIED', `SKIPPED, because the secrets STAGING_WEB_USER and STAGING_WEB_PASSWORD are not set. Nothing was opened. ${HELP}`);
  if (answer.status === 401) return all('FAILED', `the server refuses STAGING_WEB_USER and STAGING_WEB_PASSWORD. ${HELP}`);
  if (answer.status !== 200) return all('FAILED', `the sign-in page answers ${answer.status}`);
  if (!answer.text.includes(commit.slice(0, 12))) return all('NOT VERIFIED', 'SKIPPED, because staging runs another commit than this one. The run of that commit looks at it.');
  if (!quick) return { library: true, application: false, lines: [[APPLICATION, 'NOT VERIFIED', `SKIPPED, because the secret STAGING_QUICK_PASSWORD is not set. ${HELP}`]] };
  return { library: true, application: true, lines: [] };
}

if (process.argv[2] === '--self-test') {
  const secrets = { user: 'u', password: 'p', quick: 'q' }, good = { status: 200, text: 'commit 0123456789abcdef' }, commit = '0123456789abcdef';
  const states = (...input) => { const { library, application, lines } = decide(...input); return [library, application, ...lines.map(line => line[1])]; };
  assert.deepEqual(states({ ...secrets, password: '' }, null, commit), [false, false, 'NOT VERIFIED', 'NOT VERIFIED']);
  assert.deepEqual(states({ ...secrets, user: '' }, null, commit), [false, false, 'NOT VERIFIED', 'NOT VERIFIED']);
  assert.deepEqual(states(secrets, { status: 401, text: '' }, commit), [false, false, 'FAILED', 'FAILED']);
  assert.deepEqual(states(secrets, { status: 502, text: '' }, commit), [false, false, 'FAILED', 'FAILED']);
  assert.deepEqual(states(secrets, good, 'f'.repeat(16)), [false, false, 'NOT VERIFIED', 'NOT VERIFIED']);
  assert.deepEqual(states({ ...secrets, quick: '' }, good, commit), [true, false, 'NOT VERIFIED']);
  assert.deepEqual(states(secrets, good, commit), [true, true]);
  console.log('What of staging can be looked at: 7 cases, 0 failed');
} else {
  const { STAGING_URL: url = 'https://staging.lozema.com', STAGING_WEB_USER: givenUser = '', STAGING_WEB_PASSWORD: givenPassword = '', STAGING_QUICK_PASSWORD: quick = '' } = process.env;
  /* A pasted value easily brings a line break with it. */
  const user = givenUser.trim(), password = givenPassword.trim();
  let answer = null;
  if (user && password) {
    answer = await fetch(`${url}/account/sign-in`, { headers: { authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}` }, signal: AbortSignal.timeout(30_000) })
      .then(async got => ({ status: got.status, text: await got.text() }), () => ({ status: 'nothing', text: '' }));
  }
  const { library, application, lines } = decide({ user, password, quick }, answer, process.argv[2]);
  for (const line of lines) report(...line);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `library=${library}\napplication=${application}\n`);
  process.exitCode = lines.some(line => line[1] === 'FAILED') ? 1 : 0;
}
