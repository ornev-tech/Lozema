/** @jsxImportSource react */
import { formatCount } from '@lozema/core';
import { useEffect, useEffectEvent, useState } from 'react';
import { announce, Button, Callout, CloseButton, Dialog, useReader } from '../../index';
import { minuteCount, secondCount, useWords } from './words';

export interface SessionNoticeProps {
  /** The moment at which the server ends the session, `2026-12-22T10:30:00Z`. The server decides it, and every answer of the server can move it. */
  endsAt: string;
  /** How many seconds before that the notice opens. People need time to find it and to read it. */
  warnBefore?: number | undefined;
  /** Asks the server to keep the session. Then give the new `endsAt`. */
  onStay: () => Promise<unknown>;
  onLeave: () => void;
  /** The page to sign in. It opens in a new window, so that nothing on this page is lost. */
  signInHref: string;
}
/* Every second would be too much to listen to. */
const SAID = [60, 30, 10];
const secondsTo = (moment: string, now: number) => Math.ceil((Date.parse(moment) - now) / 1000);

/** Warns before the session ends. It counts with the clock, so it is right after a computer has slept. */
export function SessionNotice({ endsAt, warnBefore = 120, onStay, onLeave, signInHref }: SessionNoticeProps) {
  const reader = useReader();
  const words = useWords();
  const [now, setNow] = useState(() => Date.now());
  const left = secondsTo(endsAt, now);
  const [closed, setClosed] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [isFailed, setFailed] = useState(false);
  const inWords = (seconds: number) => (seconds > 90 ? formatCount(Math.ceil(seconds / 60), minuteCount, reader) : formatCount(Math.max(0, seconds), secondCount, reader));
  const tick = useEffectEvent(() => {
    const next = secondsTo(endsAt, Date.now());
    if (next !== left && SAID.includes(next)) announce(words.left.replace('#', inWords(next)));
    setNow(Date.now());
  });
  useEffect(() => {
    const timer = setInterval(() => tick(), 1000);
    return () => clearInterval(timer);
  }, []);

  const isOver = left <= 0;
  const stay = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await onStay();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  if (isOver) {
    return (
      <Dialog open={closed !== endsAt} size="sm" title={words.over} onClose={() => setClosed(endsAt)} footer={<><a className="lz-btn lz-btn-main" href={signInHref} target="_blank" rel="noopener" onClick={() => setClosed(endsAt)}>{words.signIn}</a><CloseButton>{words.close}</CloseButton></>}>
        <p>{words.overText}</p>
      </Dialog>
    );
  }
  return (
    /* Escape means "I am here", as the first button does. */
    <Dialog open={left <= warnBefore} size="sm" title={words.soon} onClose={() => void stay()} footer={<><Button variant="main" busy={isBusy} onClick={() => void stay()}>{words.stay}</Button><Button onClick={onLeave}>{words.leave}</Button></>}>
      <p>{words.left.replace('#', inWords(left))}</p>
      {isFailed ? <Callout tone="danger" title={words.noStay} announce /> : null}
    </Dialog>
  );
}
