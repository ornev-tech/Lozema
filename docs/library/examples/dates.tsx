/** @jsxImportSource react */
import { DatePicker, DateRangePicker, DateText, DateTimePicker, Field, LozemaProvider, RelativeTime, TimePicker, useReader, type DateRange } from '@lozema/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];
/* A fixed moment, so that the pictures do not change every day. */
const settings = { now: '2026-12-23T09:00:00+03:00', timeZone: 'Asia/Riyadh' };
const withHijri = { ...settings, hijri: true, hour12: true };

function Dates({ t, isOpen }: { t: Words; isOpen: boolean }) {
  const [delivery, setDelivery] = useState<string | null>('2026-12-22');
  const [period, setPeriod] = useState<DateRange>({ from: '2026-12-01', to: '2026-12-22' });
  const [opening, setOpening] = useState<string | null>('10:30');
  const [meeting, setMeeting] = useState<string | null>('2026-12-22T10:30:00+03:00');
  const [visit, setVisit] = useState<string | null>('2026-12-24');
  const [call, setCall] = useState<string | null>('2026-03-28T02:30:00+01:00');
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isOpen) page.current?.querySelector('button')?.click();
  }, [isOpen]);
  return (
    <>
      <h1>{t('التاريخ والوقت', 'Date and time')}</h1>
      <Part title={t('الحقول', 'Fields')} wide>
      <div className="lib-form" ref={page}>
        <Field label={t('تاريخ التسليم', 'Delivery date')}>
          <DatePicker value={delivery} onChange={setDelivery} min="2026-12-05" max="2027-02-28" />
        </Field>
        <Field label={t('فترة التقرير', 'Report period')} group>
          <DateRangePicker value={period} onChange={setPeriod} maxDays={90} />
        </Field>
        <Field label={t('وقت الافتتاح', 'Opening time')}>
          <TimePicker value={opening} onChange={setOpening} />
        </Field>
        <Field label={t('موعد الاجتماع', 'Meeting time')} group>
          <DateTimePicker value={meeting} onChange={setMeeting} />
        </Field>
        <Field label={t('موعد المكالمة مع برلين', 'Call with Berlin')} group>
          <DateTimePicker value={call} onChange={setCall} timeZone="Europe/Berlin" />
        </Field>
        <Field label={t('موعد التركيب', 'Installation date')}>
          <DatePicker value={visit} onChange={setVisit} closed={day => new Date(day).getUTCDay() === 5 && t('لا تركيب يوم الجمعة', 'No installation on Fridays')} />
        </Field>
        <Field label={t('تاريخ الإنشاء', 'Created on')}>
          <DatePicker value="2026-11-02" onChange={() => {}} disabled />
        </Field>
      </div>
      <p className="lz-muted" data-test="values">
        {JSON.stringify([delivery, period.from, period.to, opening, meeting, call])}
      </p>
      </Part>
      <Part title={t('عرض التاريخ', 'Shown dates')} wide>
        <p>
          <DateText value="2026-12-22" hijri />
        </p>
        <p>
          <RelativeTime value="2026-12-23T08:55:00+03:00" /> · <RelativeTime value="2026-12-22T08:00:00+03:00" /> · <RelativeTime value="2026-11-02T08:00:00+03:00" />
        </p>
      </Part>
    </>
  );
}

/* The same page with other settings around it. */
function With({ dates, children }: { dates: typeof settings; children: ReactNode }) {
  return (
    <LozemaProvider {...useReader()} dates={dates}>
      {children}
    </LozemaProvider>
  );
}
export const dates: Example = t => <With dates={settings}><Dates t={t} isOpen={false} /></With>;
export const datesHijri: Example = t => <With dates={withHijri}><Dates t={t} isOpen /></With>;
