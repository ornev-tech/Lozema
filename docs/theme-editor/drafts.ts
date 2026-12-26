import type { Draft } from './theme';

/** Everything a person is working on. Each draft has its own way back and forward, which ends with the visit. */
export interface Desk {
  drafts: readonly Draft[];
  current: string;
  steps: Readonly<Record<string, { back: readonly Draft[]; forward: readonly Draft[] }>>;
  /** What the last step changed: pulling a color through a palette is one step, not a hundred. */
  last: { what: string; at: number } | null;
}
export type Act =
  | { do: 'change'; to: Draft; what: string; at: number }
  | { do: 'open'; key: string }
  | { do: 'add'; draft: Draft }
  | { do: 'remove'; key: string }
  | { do: 'back' | 'forward' };

const STEPS = 100;
const TOGETHER = 700;
const none = { back: [], forward: [] };

export const freshDraft = (title: string, key: string): Draft => ({ key, title, id: 'my-theme', base: 'azure-accessible', changes: {} });
export const currentOf = (desk: Desk): Draft => desk.drafts.find(draft => draft.key === desk.current) ?? desk.drafts[0]!;

export function act(desk: Desk, step: Act): Desk {
  const now = currentOf(desk);
  const steps = desk.steps[now.key] ?? none;
  const put = (draft: Draft, next: { back: readonly Draft[]; forward: readonly Draft[] }, last: Desk['last'] = null): Desk =>
    ({ ...desk, drafts: desk.drafts.map(one => (one.key === draft.key ? draft : one)), steps: { ...desk.steps, [draft.key]: next }, last });
  switch (step.do) {
    case 'change': {
      const isSame = desk.last?.what === step.what && step.at - desk.last.at < TOGETHER;
      return put(step.to, { back: isSame ? steps.back : [...steps.back, now].slice(-STEPS), forward: [] }, { what: step.what, at: step.at });
    }
    case 'back': return steps.back.length ? put(steps.back.at(-1)!, { back: steps.back.slice(0, -1), forward: [now, ...steps.forward] }) : desk;
    case 'forward': return steps.forward.length ? put(steps.forward[0]!, { back: [...steps.back, now], forward: steps.forward.slice(1) }) : desk;
    case 'open': return { ...desk, current: step.key, last: null };
    case 'add': return { ...desk, drafts: [...desk.drafts, step.draft], current: step.draft.key, last: null };
    case 'remove': {
      const drafts = desk.drafts.filter(draft => draft.key !== step.key);
      return drafts.length ? { ...desk, drafts, current: desk.current === step.key ? drafts[0]!.key : desk.current, last: null } : desk;
    }
  }
}

/** `mine`, or `mine-2` when there is one already. */
export const freeName = (wanted: string, taken: readonly string[]): string => {
  if (!taken.includes(wanted)) return wanted;
  const stem = wanted.replace(/[- ]\d+$/, '');
  const joint = /^[a-z0-9-]+$/.test(wanted) ? '-' : ' ';
  for (let number = 2; ; number++) if (!taken.includes(`${stem}${joint}${number}`)) return `${stem}${joint}${number}`;
};

const KEY = 'lozema-theme-drafts';
const BEFORE = 'lozema-theme-draft';
export const keepDrafts = ({ drafts, current }: Desk): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 2, drafts, current }));
    localStorage.removeItem(BEFORE);
  } catch {
    /* A browser that refuses to store loses the drafts with the page, nothing else. */
  }
};
/** What the last visit left. `check` gives back a draft with only the values that are still valid, or null. */
export const keptDrafts = (title: string, check: (kept: Partial<Draft>) => Omit<Draft, 'key'> | null): Desk => {
  const fresh = freshDraft(title, 'first');
  let drafts: Draft[] = [];
  let current = '';
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { drafts?: Partial<Draft>[]; current?: string } | null;
    /* The first editor kept one draft without a title. */
    const all = kept?.drafts ?? [JSON.parse(localStorage.getItem(BEFORE) ?? 'null') as Partial<Draft> | null].filter(one => one !== null);
    drafts = all.flatMap((one, i) => {
      const good = check({ title, ...one });
      return good ? [{ ...good, key: typeof one.key === 'string' ? one.key : `kept-${i}` }] : [];
    });
    current = kept?.current ?? '';
  } catch {
    /* Something else wrote there: start afresh. */
  }
  if (!drafts.length) drafts = [fresh];
  return { drafts, current: drafts.some(draft => draft.key === current) ? current : drafts[0]!.key, steps: {}, last: null };
};
