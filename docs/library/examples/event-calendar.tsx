/** @jsxImportSource react */
import { LozemaProvider } from '@lozema/react';
import { EventCalendar, type CalendarEvent, type CalendarView, type Period } from '@lozema/react/event-calendar';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const eventsOf = (t: Words): CalendarEvent[] => [
  { id: 'a', title: t('تسليم الطلب 1042', 'Deliver order 1042'), start: '2026-12-22T07:00:00Z', end: '2026-12-22T08:30:00Z', tone: 'info', detail: t('مخزن القاهرة', 'Cairo warehouse'), href: '#order-1042' },
  { id: 'b', title: t('اتصال بالمورد', 'Call the supplier'), start: '2026-12-22T07:30:00Z', end: '2026-12-22T08:00:00Z', tone: 'neutral' },
  { id: 'c', title: t('استلام شحنة Haly', 'Receive the Haly shipment'), start: '2026-12-22T10:00:00Z', tone: 'success' },
  { id: 'd', title: t('سداد فاتورة متأخرة', 'Pay a late invoice'), start: '2026-12-22', tone: 'danger' },
  { id: 'e', title: t('جرد المخزن', 'Count the stock'), start: '2026-12-23', end: '2026-12-25', tone: 'warning' },
  /* From the evening until the next morning. */
  { id: 'f', title: t('نقل إلى الإسكندرية', 'Drive to Alexandria'), start: '2026-12-24T20:00:00Z', end: '2026-12-25T04:00:00Z', tone: 'info' },
  { id: 'g', title: 'Haly Red launch', start: '2026-12-03T09:00:00Z', end: '2026-12-03T10:00:00Z', tone: 'neutral' },
  { id: 'h', title: t('مراجعة الأسعار', 'Review the prices'), start: '2027-01-05T09:00:00Z', tone: 'neutral' },
];

function Calendar({ t, start, events, busy = false }: { t: Words; start: CalendarView; events: CalendarEvent[]; busy?: boolean }) {
  const [view, setView] = useState(start);
  const [date, setDate] = useState('2026-12-22');
  const [period, setPeriod] = useState<Period | null>(null);
  return (
    <LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ now: '2026-12-22T08:15:00Z', timeZone: 'Africa/Cairo', weekStart: 6 }}>
      <h1>{t('مواعيد التسليم', 'Dates of delivery')}</h1>
      <EventCalendar label={t('التسليم', 'Deliveries')} events={events} view={view} onViewChange={setView} date={date} onDateChange={setDate} onPeriod={setPeriod} busy={busy} />
      <output data-period={period ? `${period.from} ${period.to}` : ''} />
    </LozemaProvider>
  );
}
export const eventCalendar: Example = t => <Calendar t={t} start="month" events={eventsOf(t)} />;
export const eventWeek: Example = t => <Calendar t={t} start="week" events={eventsOf(t)} />;
export const eventDay: Example = t => <Calendar t={t} start="day" events={eventsOf(t)} />;
export const eventList: Example = t => <Calendar t={t} start="agenda" events={eventsOf(t)} />;
export const eventCalendarEmpty: Example = t => <Calendar t={t} start="agenda" events={[]} busy />;
