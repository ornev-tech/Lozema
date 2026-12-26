/** @jsxImportSource react */
/* oxlint-disable react/no-unstable-nested-components -- the cells of a table are functions that return a part of a row, not components */
import { Button, Callout, EmptyState, PageHeader, ProgressBar, showToast, StatusDot, Switch, type Tone } from '@lozema/react';
import { StatusHistory } from '@lozema/react/advanced-charts';
import { Accordion, Card, KeyValueList } from '@lozema/react/content';
import { SimpleTable } from '@lozema/react/simple-table';
import { useEffect, useRef, useState } from 'react';
import { Moment, PageState, type PatternProps } from './PageState';
import { useNumber, type Both, type Words } from './words';

interface Run { id: string; at: string; seconds: number; failed: boolean }
interface Job { id: string; name: Both; every: Both; next: string; on: boolean; runs: readonly Run[] }
const runsOf = (hour: string, failed: readonly number[]): Run[] => Array.from({ length: 7 }, (_, i) => ({ id: String(i), at: `2026-12-${16 + i}T${hour}:00Z`, seconds: 18 + i * 3, failed: failed.includes(i) }));
const jobs: readonly Job[] = [
  { id: 'backup', name: ['النسخ الاحتياطي', 'Backup'], every: ['كل ليلة 03:00', 'Every night at 03:00'], next: '2026-12-23T00:00:00Z', on: true, runs: runsOf('00:00', [3]) },
  { id: 'prices', name: ['استيراد الأسعار', 'Import of prices'], every: ['كل يوم 08:00', 'Every day at 08:00'], next: '2026-12-23T05:00:00Z', on: true, runs: runsOf('05:00', [6]) },
  { id: 'mail', name: ['إرسال البريد المنتظر', 'Send waiting mail'], every: ['كل يوم 09:00', 'Every day at 09:00'], next: '2026-12-23T06:00:00Z', on: false, runs: runsOf('06:00', []) },
];

function JobCard({ t, job, mayRun }: { t: Words; job: Job; mayRun: boolean }) {
  const number = useNumber();
  const [isOn, setOn] = useState(job.on);
  const [runs, setRuns] = useState(job.runs);
  const [progress, setProgress] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  const last = runs.at(-1)!;
  const name = t(...job.name);
  const resultOf = (run: Run) => (run.failed ? t('فشل', 'Failed') : t('نجح', 'Succeeded'));
  const now: [Tone, string] = progress !== null ? ['info', t('يعمل الآن', 'Running')] : !isOn ? ['neutral', t('متوقف', 'Paused')] : last.failed ? ['danger', t('فشلت آخر مرة', 'The last run failed')] : ['success', t('يعمل في موعده', 'On schedule')];
  const start = () => {
    let part = 0;
    setProgress(0);
    timer.current = setInterval(() => {
      part += 0.2;
      setProgress(part);
      if (part < 1) return;
      clearInterval(timer.current);
      setProgress(null);
      setRuns([...runs, { id: String(runs.length), at: '2026-12-22T12:00:00Z', seconds: 2, failed: false }]);
      showToast(`${name}: ${t('انتهى بنجاح', 'finished')}`);
    }, 350);
  };
  return (
    <Card title={name} actions={<StatusDot tone={now[0]}>{now[1]}</StatusDot>} footer={(
      <div className="pattern-row pattern-end">
        <Switch label={t('يعمل في موعده', 'Runs on schedule')} disabled={!mayRun} checked={isOn} onChange={setOn} />
        <Button icon="refresh" busy={progress !== null} disabled={!mayRun} aria-label={`${t('تشغيل الآن', 'Run now')}: ${name}`} onClick={start}>{t('تشغيل الآن', 'Run now')}</Button>
      </div>
    )}>
      <div className="pattern">
        {progress === null ? null : <ProgressBar label={name} value={progress} />}
        {last.failed && progress === null ? <Callout tone="danger" title={t('لم يُعثر على ملف الأسعار', 'The file with the prices was not found')}>{t('تحقق من المجلد ثم شغّل العملية.', 'Check the folder, then run the job.')}</Callout> : null}
        <KeyValueList items={[{ label: t('الموعد', 'Schedule'), value: t(...job.every) }, { label: t('المرة التالية', 'Next run'), value: isOn ? <Moment value={job.next} /> : t('لا موعد', 'None') }, { label: t('آخر مرة', 'Last run'), value: <Moment value={last.at} /> }]} />
        <StatusHistory label={name} runs={runs.map(run => ({ id: run.id, tone: run.failed ? 'danger' : 'success', text: `${run.at.slice(8, 10)}/12/2026: ${resultOf(run)}` }))} />
        <Accordion level={3} items={[{ id: 'runs', title: t('آخر المرات', 'Last runs'), content: (
          <SimpleTable label={`${t('آخر مرات', 'Last runs of')} ${name}`} rows={runs.toReversed().slice(0, 4)} rowId={({ id }) => id} rowName={({ at }) => at} columns={[
            { id: 'at', title: t('الوقت', 'Time'), cell: run => <Moment value={run.at} /> },
            { id: 'result', title: t('النتيجة', 'Result'), cell: run => <StatusDot tone={run.failed ? 'danger' : 'success'}>{resultOf(run)}</StatusDot> },
            { id: 'seconds', title: t('المدة', 'Took'), number: true, cell: run => <><bdi className="lz-num">{number(run.seconds)}</bdi> {t('ث', 's')}</> },
          ]} />
        ) }]} />
      </div>
    </Card>
  );
}

/** Without the right to run jobs the page can be read, and its buttons are off. */
export function JobsPage({ t, state = 'ready' }: PatternProps) {
  const mayRun = state !== 'denied';
  return (
    <>
      <PageHeader title={t('العمليات المجدولة', 'Background jobs')} />
      <PageState t={t} state={mayRun ? state : 'ready'} shape="card" empty={<EmptyState kind="noData" title={t('لا عمليات مسجلة', 'No jobs registered')} />}>
        <div className="pattern">
          {mayRun ? null : <Callout title={t('للقراءة فقط: لا تملك صلاحية تشغيل العمليات', 'Read only: you have no right to run jobs')} />}
          <div className="pattern-jobs">{jobs.map(job => <JobCard key={job.id} t={t} job={job} mayRun={mayRun} />)}</div>
        </div>
      </PageState>
    </>
  );
}
