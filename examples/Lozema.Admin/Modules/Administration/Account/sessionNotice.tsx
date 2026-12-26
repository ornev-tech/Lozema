/** @jsxImportSource react */
import { isLanguage } from '@lozema/core';
import { LozemaProvider } from '@lozema/react';
import { SessionNotice } from '@lozema/react/advanced-records';
import { useEffect, useEffectEvent, useState } from 'react';
import { createRoot } from 'react-dom/client';

interface Watched {
  /** GET tells how long the session still has, POST uses it. */
  session: URL;
  secondsLeft: number;
  warnBefore: number;
  token: () => string;
  /** The session has time again, and the notice is gone. */
  onLonger: () => void;
}
/** Another window of the same browser may have used the session, or ended it. */
const ASK_EVERY = 10_000;

const ask = async (address: URL, init?: RequestInit): Promise<number> => {
  const answer = await fetch(address, init);
  /* After the end the answer is the page to sign in. */
  if (!answer.ok || answer.redirected) throw new Error(String(answer.status));
  return ((await answer.json()) as { secondsLeft: number }).secondsLeft;
};
const endOf = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

function Notice({ session, secondsLeft, warnBefore, token, onLonger }: Watched) {
  const [endsAt, setEndsAt] = useState(() => endOf(secondsLeft));
  const take = useEffectEvent((seconds: number) => {
    if (seconds > warnBefore) return onLonger();
    /* The same end again, give or take the way of the answer. */
    if (seconds && Math.abs(Date.parse(endOf(seconds)) - Date.parse(endsAt)) > 2000) setEndsAt(endOf(seconds));
    else if (!seconds && Date.parse(endsAt) > Date.now()) setEndsAt(endOf(0));
  });
  useEffect(() => {
    const look = () => { ask(session).then(take, () => { /* No connection. The clock of the notice goes on. */ }); };
    const timer = setInterval(look, ASK_EVERY);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, [session]);
  const stay = async () => {
    const seconds = await ask(session, { method: 'POST', headers: { 'X-CSRF-TOKEN': token() } });
    /* After twelve hours only a new sign-in helps. */
    if (seconds <= warnBefore) throw new Error('The session cannot last longer.');
    onLonger();
  };
  return <SessionNotice endsAt={endsAt} warnBefore={warnBefore} onStay={stay} onLeave={() => document.querySelector<HTMLFormElement>('form[action$="/account/sign-out"]')?.requestSubmit()} signInHref={new URL('sign-in', session).href} />;
}

/** Opens the warning over the page. Nothing on the page is lost, whatever the person answers. */
export function showSessionNotice(watched: Watched): void {
  const { lang, dataset } = document.documentElement;
  const place = document.body.appendChild(document.createElement('div'));
  const root = createRoot(place);
  let isGone = false;
  const onLonger = () => {
    if (isGone) return;
    isGone = true;
    root.unmount();
    place.remove();
    watched.onLonger();
  };
  root.render(<LozemaProvider language={isLanguage(lang) ? lang : 'ar'} digits={dataset['digits'] === 'arab' ? 'arab' : 'latn'}><Notice {...watched} onLonger={onLonger} /></LozemaProvider>);
}
