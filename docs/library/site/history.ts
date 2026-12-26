import { useReducer } from 'react';

interface Steps<Value> {
  past: readonly Value[];
  now: Value;
  next: readonly Value[];
  /** What the last step changed, and when: typing a word is one step, not one for each letter. */
  last: string;
  at: number;
}
type Move<Value> = { kind: 'set'; change: (now: Value) => Value; what: string; at: number } | { kind: 'undo' | 'redo' };
const MOST_STEPS = 100;
const ONE_STEP_MS = 800;

const move = <Value>(steps: Steps<Value>, action: Move<Value>): Steps<Value> => {
  const { past, now, next } = steps;
  if (action.kind === 'set') {
    const isSame = action.what !== '' && action.what === steps.last && action.at - steps.at < ONE_STEP_MS;
    return { past: isSame ? past : [...past, now].slice(-MOST_STEPS), now: action.change(now), next: [], last: action.what, at: action.at };
  }
  if (action.kind === 'undo') return past.length ? { past: past.slice(0, -1), now: past.at(-1)!, next: [now, ...next], last: '', at: 0 } : steps;
  return next.length ? { past: [...past, now], now: next[0]!, next: next.slice(1), last: '', at: 0 } : steps;
};

/** A value whose changes can be taken back. */
export const useHistory = <Value>(first: () => Value) => {
  const [{ past, now, next }, act] = useReducer(move<Value>, null, () => ({ past: [], now: first(), next: [], last: '', at: 0 }));
  return {
    now,
    /** `what` names the thing that changes, such as the property that is typed. */
    set: (change: (now: Value) => Value, what = '') => act({ kind: 'set', change, what, at: Date.now() }),
    undo: past.length ? () => act({ kind: 'undo' }) : undefined,
    redo: next.length ? () => act({ kind: 'redo' }) : undefined,
  };
};
