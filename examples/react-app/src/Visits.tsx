import type { Language } from '@lozema/core';
import { showToast } from '@lozema/react';
import { GanttChart, Scheduler, type GanttTask, type SchedulerChange, type SchedulerEvent, type SchedulerView } from '@lozema/react/planning';
import { useState } from 'react';

/** Who visits which customer at which hour, and the plan of the work around it. */
export function Visits({ language }: { language: Language }) {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [view, setView] = useState<SchedulerView>('day');
  const [date, setDate] = useState('2026-12-22');
  const [visits, setVisits] = useState<readonly SchedulerEvent[]>([
    { id: 'a', row: 'sara', title: t('تركيب جهاز', 'Install a device'), start: '2026-12-22T09:00:00Z', end: '2026-12-22T10:00:00Z' },
    { id: 'b', row: 'omar', title: t('صيانة', 'Service'), start: '2026-12-22T09:30:00Z', end: '2026-12-22T11:00:00Z', tone: 'info' },
  ]);
  const [tasks, setTasks] = useState<readonly GanttTask[]>([
    { id: 'buy', text: t('شراء القطع', 'Buy the parts'), start: '2026-12-20', end: '2026-12-22', progress: 100 },
    { id: 'mount', text: t('التركيب', 'Mount them'), start: '2026-12-23', end: '2026-12-26', after: ['buy'] },
  ]);
  /* The component only asks. What is allowed is decided here, or by your server. */
  const move = ({ event, start, end, row }: SchedulerChange) => {
    const isTaken = visits.some(one => one.id !== event.id && one.row === row && Date.parse(one.start) < Date.parse(end) && Date.parse(start) < Date.parse(one.end));
    if (isTaken) showToast(t('هذا الوقت محجوز', 'This time is taken'), { tone: 'danger' });
    else setVisits(visits.map(one => (one.id === event.id ? { ...one, start, end, row } : one)));
  };

  return (
    <>
      <Scheduler label={t('الزيارات', 'Visits')} rows={[{ id: 'sara', text: t('سارة', 'Sara') }, { id: 'omar', text: t('عمر', 'Omar') }]} events={visits} view={view} onViewChange={setView} date={date} onDateChange={setDate} onChange={move} step={30} />
      <GanttChart label={t('خطة التركيب', 'Plan of the work')} scale="days" tasks={tasks} onChange={({ id, start, end }) => setTasks(tasks.map(task => (task.id === id ? { ...task, start, end } : task)))} />
    </>
  );
}
