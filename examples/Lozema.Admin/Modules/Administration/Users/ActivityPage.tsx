/** @jsxImportSource react */
import { Badge, Button, Callout, ConfirmDialog, SegmentedControl, showToast, Skeleton, Toasts } from '@lozema/react';
import { resolveUrl, stringFormat, type ListResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Names } from '../../Audit/entries.ts';
import { PersonHistory, RecordHistory } from '../../Audit/RecordHistory.tsx';
import { ask, inPage, momentText, pageData, say } from '../../Shared/page.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';

interface PageData { UserId: number; DisplayName: string; IsOwn: boolean; Names?: Names }
interface Session { Key: string; CreatedDate: string; LastSeenDate: string; EndedDate?: string; EndReason?: string; IsOpen?: boolean; WithSecondStep?: boolean; Browser?: string; IPAddress?: string }
type Part = 'sessions' | 'by' | 'about';

const STEP = 20;
const text = (key: string) => say(`Site.Activity.${key}`);
const page = pageData<PageData>();
const Moment = ({ of }: { of: string }) => <span className="lz-num lz-ltr">{momentText(of)}</span>;

function Sessions({ onEnded }: { onEnded: () => void }) {
  const [most, setMost] = useState(STEP);
  const [found, setFound] = useState<ListResponse<Session> | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [isAsking, setAsking] = useState(false);
  const { withPassword, dialog } = usePasswordAgain();
  const read = useCallback(() => ask<ListResponse<Session>>('Administration/PersonSession/List', { UserId: page.UserId, Take: most }), [most]);
  useEffect(() => {
    let isHere = true;
    read().then(now => { if (isHere) setFound(now); }, (error: Error) => { if (isHere) setProblem(error.message); });
    return () => { isHere = false; };
  }, [read]);
  /** Without a session it ends all of them. */
  const end = async (session?: Session) => {
    setAsking(false);
    setBusy(session?.Key ?? 'all');
    setProblem(null);
    try {
      await withPassword(() => ask('Administration/PersonSession/End', { UserId: page.UserId, ...(session ? { Key: session.Key } : {}) }));
      setFound(await read());
      showToast(text(session ? 'Ended' : 'AllEnded'));
      onEnded();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setBusy(null);
  };
  const sessions = found?.Entities ?? [];
  const isOpen = sessions.some(session => session.IsOpen);
  return (
    <>
      <p>{text('SessionsHelp')}</p>
      {problem ? <Callout tone="danger" title={text('Failed')} announce>{problem}</Callout> : null}
      {page.IsOwn ? <Callout title={text('OwnAccount')}><a className="lz-link" href={resolveUrl('~/account/sessions')}>{text('OwnSessions')}</a></Callout> : null}
      {found ? null : problem ? null : <Skeleton />}
      {found && !sessions.length ? <p>{text('NoSessions')}</p> : null}
      {sessions.length ? (
        <ul className="lz-section host-devices">
          {sessions.map(session => (
            <li key={session.Key}>
              <div>
                <strong><bdi>{session.Browser ?? text('UnknownBrowser')}</bdi></strong>{' '}
                <Badge tone={session.IsOpen ? 'success' : undefined}>{text(session.IsOpen ? 'Open' : session.EndReason ? `Ended${session.EndReason}` : 'Expired')}</Badge>{' '}
                {session.WithSecondStep ? <Badge>{text('SecondStep')}</Badge> : null}
                <p>{text('SignedIn')} <Moment of={session.CreatedDate} /> · {text('LastSeen')} <Moment of={session.EndedDate ?? session.LastSeenDate} /></p>
                {session.IPAddress ? <p>{text('Address')} <bdi className="lz-num">{session.IPAddress}</bdi></p> : null}
              </div>
              {session.IsOpen && !page.IsOwn ? <Button busy={busy === session.Key} disabled={busy !== null} aria-label={`${text('End')}: ${session.Browser ?? text('UnknownBrowser')}`} onClick={() => end(session)}>{text('End')}</Button> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="host-actions">
        {(found?.TotalCount ?? 0) > sessions.length ? <Button onClick={() => setMost(most + STEP)}>{text('Older')}</Button> : null}
        {isOpen && !page.IsOwn ? <Button variant="danger" busy={busy === 'all'} disabled={busy !== null} onClick={() => setAsking(true)}>{text('EndAll')}</Button> : null}
      </div>
      <ConfirmDialog open={isAsking} danger title={stringFormat(text('EndAllQuestion'), page.DisplayName)} confirmText={text('EndAll')} cancelText={text('Keep')} onCancel={() => setAsking(false)} onConfirm={() => end()}>
        {text('EndAllMeaning')}
      </ConfirmDialog>
      {dialog}
    </>
  );
}

function Activity() {
  const [part, setPart] = useState<Part>('sessions');
  const [version, setVersion] = useState(0);
  const parts = [{ value: 'sessions', text: text('Sessions') }, { value: 'by', text: text('By') }, { value: 'about', text: text('About') }] as const;
  return (
    <>
      {page.Names ? <div className="host-tabs"><SegmentedControl label={text('Title')} items={parts} value={part} onChange={setPart} /></div> : <h2>{text('Sessions')}</h2>}
      {part === 'sessions' || !page.Names ? <Sessions onEnded={() => setVersion(version + 1)} />
        : part === 'by' ? <PersonHistory names={page.Names} id={page.UserId} /> : <RecordHistory names={page.Names} type="Administration.User" id={page.UserId} version={version} />}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('activity')!).render(inPage(<Activity />));
