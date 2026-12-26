/** @jsxImportSource react */
import * as Plans from '@lozema/react/planning';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/planning/planning.css';

export const Scheduler: Sample = ({ t }) => {
  const [view, setView] = useState<Plans.SchedulerView>('day');
  const [date, setDate] = useState('2026-12-22');
  const [events, setEvents] = useState<readonly Plans.SchedulerEvent[]>([
    { id: '1', title: t('استلام شحنة', 'Receive a shipment'), row: 'sara', start: '2026-12-22T06:00:00Z', end: '2026-12-22T08:00:00Z', tone: 'info' },
    { id: '2', title: t('جرد الرف 4', 'Count shelf 4'), row: 'sara', start: '2026-12-22T10:00:00Z', end: '2026-12-22T11:30:00Z' },
    { id: '3', title: t('تجهيز الطلبات', 'Prepare the orders'), row: 'omar', start: '2026-12-22T07:00:00Z', end: '2026-12-22T10:00:00Z', tone: 'success' },
    { id: '4', title: t('صيانة الرافعة', 'Forklift service'), row: 'omar', start: '2026-12-22T09:00:00Z', end: '2026-12-22T11:00:00Z', tone: 'warning', detail: t('الرافعة 2، المدخل الشمالي', 'Forklift 2, north entrance') },
  ]);
  return (
    <Plans.Scheduler
      label={t('ورديات المخزن', 'Shifts of the warehouse')}
      rows={[{ id: 'sara', text: t('سارة', 'Sara'), detail: t('الاستلام', 'Receiving') }, { id: 'omar', text: t('عمر', 'Omar'), detail: t('التجهيز', 'Packing') }, { id: 'huda', text: t('هدى', 'Huda'), detail: t('التجهيز', 'Packing') }]}
      events={events}
      view={view}
      onViewChange={setView}
      date={date}
      onDateChange={setDate}
      onChange={({ event, start, end, row }) => setEvents(events.map(one => (one.id === event.id ? { ...one, start, end, row } : one)))}
    />
  );
};

export const GanttChart: Sample = ({ t }) => {
  const [scale, setScale] = useState<Plans.GanttScale>('weeks');
  const [tasks, setTasks] = useState<readonly Plans.GanttTask[]>([
    { id: 'prepare', text: t('التجهيز', 'Preparing'), start: '2026-12-13', end: '2026-12-31' },
    { id: 'lease', parent: 'prepare', text: t('توقيع العقد', 'Sign the lease'), start: '2026-12-13', end: '2026-12-17', progress: 100, tone: 'success' },
    { id: 'paint', parent: 'prepare', text: t('الدهان والإضاءة', 'Paint and light'), start: '2026-12-20', end: '2026-12-31', progress: 40, after: ['lease'] },
    { id: 'stock', text: t('المخزون', 'Stock'), start: '2027-01-03', end: '2027-01-14' },
    { id: 'shelves', parent: 'stock', text: t('تركيب الرفوف', 'Put up the shelves'), start: '2027-01-03', end: '2027-01-07', after: ['paint'] },
    { id: 'fill', parent: 'stock', text: t('ملء الرفوف', 'Fill the shelves'), start: '2027-01-10', end: '2027-01-14', after: ['shelves'] },
    { id: 'open', text: t('يوم الافتتاح', 'Opening day'), start: '2027-01-17', end: '2027-01-17', milestone: true, after: ['fill'] },
  ]);
  return (
    <Plans.GanttChart
      label={t('افتتاح فرع جدة', 'Opening the Jeddah branch')}
      tasks={tasks}
      scale={scale}
      onScaleChange={setScale}
      daysOff={[5, 6]}
      onChange={({ id, start, end }) => setTasks(tasks.map(task => (task.id === id ? { ...task, start, end } : task)))}
    />
  );
};
