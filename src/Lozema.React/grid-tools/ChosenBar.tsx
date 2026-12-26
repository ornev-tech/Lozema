/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import type { KeyboardEvent, ReactNode } from 'react';
import { Button, Callout, ProgressBar, useReader } from '../index';
import { usePanelWords } from './panelWords';
import { fill } from './words';

export interface ChosenBarProps {
  /** How many records are chosen. With 0 only the live text stays, so that the first choice is read out. */
  count: number;
  /** Where they are: on this `page`, `all` results on all pages, or on `several` pages. The bar always says it. */
  scope?: 'page' | 'several' | 'all' | undefined;
  /** All results of the list. Together with `onAll` the bar offers to choose them. */
  total?: number | undefined;
  onAll?: (() => void) | undefined;
  onNone: () => void;
  /** The actions, as buttons and menus. */
  children: ReactNode;
  /** While an action runs. The actions are then out of reach. */
  progress?: { done: number; of: number } | null | undefined;
}

/** What can be done with the chosen records. It stands above the list and takes no focus. Escape inside it chooses nothing. */
export function ChosenBar({ count, scope = 'page', total = 0, onAll, onNone, children, progress }: ChosenBarProps) {
  const words = usePanelWords();
  const reader = useReader();
  const number = (value: number) => formatNumber(value, reader);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    /* An open menu closes itself with the same key. */
    if (event.key !== 'Escape' || event.defaultPrevented || progress) return;
    event.preventDefault();
    onNone();
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the key belongs to the buttons inside
    <section className="lz-chosen" aria-label={words.chosen} hidden={!count} onKeyDown={onKeyDown}>
      <output className="lz-strong">{count ? fill({ page: words.onPage, several: words.some, all: words.onAll }[scope], number(count)) : ''}</output>
      {count ? (
        <>
          {progress ? <ProgressBar label={fill(words.running, number(progress.done), number(progress.of))} value={progress.done} max={progress.of} /> : <div className="lz-chosen-actions">{children}</div>}
          {onAll && scope !== 'all' && total > count && !progress ? <Button variant="quiet" onClick={onAll}>{fill(words.chooseAll, number(total))}</Button> : null}
          {progress ? null : <Button variant="quiet" icon="x" onClick={onNone}>{words.none}</Button>}
        </>
      ) : null}
    </section>
  );
}

export interface ChosenProblem {
  id: string | number;
  /** The name of the record, as in the list. */
  name: string;
  /** Why it was refused, in words of the person. */
  message: string;
}

/** The records for which an action failed, each with its reason. The others are done. */
export function ChosenProblems({ problems, onClose, action }: { problems: readonly ChosenProblem[]; onClose: () => void; action?: ReactNode }) {
  const words = usePanelWords();
  const reader = useReader();
  if (!problems.length) return null;
  return (
    <Callout tone="danger" title={fill(words.refused, formatNumber(problems.length, reader))} onClose={onClose} actions={action} announce>
      <ul className="lz-problems" aria-label={words.why}>
        {problems.map(one => <li key={one.id}><bdi>{one.name}</bdi>: {one.message}</li>)}
      </ul>
    </Callout>
  );
}
