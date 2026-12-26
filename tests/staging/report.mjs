/* Says in the log, beside the run and on its summary what was looked at on staging. There are three words, and a page that nobody opened is never counted as good:
   VERIFIED, a browser opened it and found nothing wrong · FAILED · NOT VERIFIED, with the reason. */
import fs from 'node:fs';

export const LIBRARY = 'Component library, Playground and theme editor';
export const APPLICATION = 'Pages of the application';

/** One line of the summary: what, the state and why. */
export function report(what, state, why) {
  console.log(`${state} · ${what}: ${why}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**${state}** · ${what}: ${why}\n\n`);
  if (process.env.GITHUB_ACTIONS && state !== 'VERIFIED') console.log(`::${state === 'FAILED' ? 'error' : 'warning'} title=Staging ${state}::${what}: ${why}`);
}
