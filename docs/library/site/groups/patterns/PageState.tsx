/** @jsxImportSource react */
/* What stands in place of the content: waiting, an error with another try, no right to see it, or nothing there yet. */
import { fromMoment, formatDateTime } from '@lozema/core';
import { Button, Callout, EmptyState, Skeleton, useDateSettings, useReader } from '@lozema/react';
import { useState, type ReactNode } from 'react';
import { wait, type Words } from './words';

export type State = 'ready' | 'loading' | 'empty' | 'error' | 'denied';
export interface PatternProps { t: Words; state?: State | undefined }

export interface PageStateProps {
  t: Words;
  state: State;
  /** Shown when there is nothing yet. */
  empty?: ReactNode;
  shape?: 'list' | 'record' | 'card' | undefined;
  children: ReactNode;
}
export function PageState({ t, state, empty, shape = 'list', children }: PageStateProps) {
  const [now, setNow] = useState(state);
  if (now === 'loading') return <div aria-busy="true" data-shows="loading"><output className="lz-sr">{t('جارٍ التحميل', 'Loading')}</output><Skeleton shape={shape} /></div>;
  if (now === 'denied') return <div data-shows="denied"><EmptyState kind="noAccess" /></div>;
  if (now === 'empty' && empty) return <div data-shows="empty">{empty}</div>;
  if (now === 'error') {
    return (
      <div data-shows="error"><Callout tone="danger" announce title={t('تعذر تحميل البيانات', 'The data could not be loaded')} actions={<Button icon="refresh" onClick={async () => { setNow('loading'); await wait(); setNow('ready'); }}>{t('إعادة المحاولة', 'Try again')}</Button>}>
        {t('تحقق من الاتصال ثم أعد المحاولة. رقم المرجع:', 'Check the connection and try again. Reference:')} <bdi className="lz-num">7F2A-91</bdi>
      </Callout></div>
    );
  }
  return children;
}

/** A moment in the time zone of the reader. */
export function Moment({ value }: { value: string }) {
  const reader = useReader();
  const { timeZone = 'UTC' } = useDateSettings();
  const { date, time } = fromMoment(value, timeZone);
  return <time dateTime={value}><bdi className="lz-num lz-ltr">{formatDateTime(`${date}T${time}`, reader)}</bdi></time>;
}
