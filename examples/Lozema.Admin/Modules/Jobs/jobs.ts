import type { Tone } from '@lozema/react';

/** JobRunItem and JobItem of the server. */
export interface Run { Id: number; Started: string; Ended?: string; Failed: boolean; Result?: string; Person?: string }
export interface Job { Key: string; Name: string; About: string; EveryMinutes: number; IsOn: boolean; NextRun?: string; Runs: Run[] }

const HOUR = 60;
const DAY = 24 * HOUR;
/** The text for how often a job runs, and its number. */
export const everyOf = (minutes: number): [key: 'EveryDay' | 'EveryHours' | 'EveryMinutes', count: number] =>
  (minutes === DAY ? ['EveryDay', 1] : minutes % HOUR === 0 ? ['EveryHours', minutes / HOUR] : ['EveryMinutes', minutes]);

export const isRunning = ({ Runs: [last] }: Job): boolean => last !== undefined && !last.Ended;
export const stateOf = (job: Job): { key: 'Running' | 'NeverRan' | 'Good' | 'Bad'; tone: Tone } => {
  const [last] = job.Runs;
  if (!last) return { key: 'NeverRan', tone: 'neutral' };
  if (!last.Ended) return { key: 'Running', tone: 'info' };
  return last.Failed ? { key: 'Bad', tone: 'danger' } : { key: 'Good', tone: 'success' };
};
/** A run of a moment took a second too. */
export const secondsOf = ({ Started, Ended }: Run): number | null => (Ended ? Math.max(1, Math.round((Date.parse(Ended) - Date.parse(Started)) / 1000)) : null);
