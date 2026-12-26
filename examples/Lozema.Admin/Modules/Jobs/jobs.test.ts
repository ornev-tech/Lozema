import { expect, test } from 'vitest';
import { everyOf, isRunning, secondsOf, stateOf, type Job, type Run } from './jobs.ts';

const run = (part: Partial<Run> = {}): Run => ({ Id: 1, Started: '2026-12-22T10:00:00Z', Ended: '2026-12-22T10:00:00.2Z', Failed: false, ...part });
const job = (...Runs: Run[]): Job => ({ Key: 'x', Name: 'x', About: '', EveryMinutes: 1440, IsOn: true, Runs });

test('how often a job runs, in the largest whole unit', () => expect([1440, 2880, 60, 90, 1].map(everyOf)).toEqual([['EveryDay', 1], ['EveryHours', 48], ['EveryHours', 1], ['EveryMinutes', 90], ['EveryMinutes', 1]]));

test('the newest run says how a job stands', () => {
  const { Ended: _, ...open } = run();
  expect([job(), job(open, run({ Failed: true })), job(run({ Failed: true }), run()), job(run(), run({ Failed: true }))].map(one => stateOf(one).key)).toEqual(['NeverRan', 'Running', 'Bad', 'Good']);
  expect([job(), job(open), job(run(), open)].map(isRunning)).toEqual([false, true, false]);
  expect([open, run(), run({ Ended: '2026-12-22T10:01:30Z' })].map(secondsOf)).toEqual([null, 1, 90]);
});
