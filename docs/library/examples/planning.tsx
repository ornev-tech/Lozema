/** @jsxImportSource react */
/* The scheduler and the Gantt chart on one page, for the pictures. */
import { GanttChart, Scheduler } from '../site/groups/planning/samples';
import { GanttEmpty, GanttLoading, GanttLocked, GanttTooEarly, SchedulerEmpty, SchedulerLoading, SchedulerLocked, SchedulerWeek } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const planning: Example = t => (
  <>
    <h1>{t('الجدولة والتخطيط', 'Scheduling and planning')}</h1>
    <Part title={t('جدول المواعيد والموارد', 'Scheduler')} wide><Scheduler t={t} /><SchedulerWeek t={t} /><SchedulerLocked t={t} /><SchedulerLoading t={t} /><SchedulerEmpty t={t} /></Part>
    <Part title={t('مخطط جانت', 'Gantt chart')} wide><GanttChart t={t} /><GanttTooEarly t={t} /><GanttLocked t={t} /><GanttLoading t={t} /><GanttEmpty t={t} /></Part>
  </>
);
