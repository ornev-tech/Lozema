/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Callout, Skeleton } from '@lozema/react';
import { ColumnChart } from '@lozema/react/charts';
import { stringFormat, type ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useState } from 'react';
import { ask, reader, say, zone } from '../Shared/page.tsx';
import { toRequest, type Filters } from './entries.ts';

interface Days extends ServiceResponse { Days: { Day: string; Entries: number }[] }
const HEIGHT = 160;

/** The entries of the list by day. A day that is chosen becomes the filter. A file of its own, loaded when somebody opens it. */
export default function DaysChart({ filters, onDay }: { filters: Filters; onDay: (day: string) => void }) {
  const [state, setState] = useState<{ days: Days['Days'] | null; problem: string | null }>({ days: null, problem: null });
  useEffect(() => {
    let isLast = true;
    ask<Days>('Audit/AuditEntry/CountByDay', { ...toRequest(filters, zone), From: filters.from, To: filters.to, TimeZone: zone })
      .then(({ Days: days }) => { if (isLast) setState({ days, problem: null }); }, (error: Error) => { if (isLast) setState({ days: null, problem: error.message }); });
    return () => { isLast = false; };
  }, [filters]);
  const { days, problem } = state;
  if (problem) return <Callout tone="danger" title={problem} announce />;
  if (!days) return <Skeleton />;
  const count = (value: number) => formatNumber(value, reader);
  return (
    <ColumnChart
      time
      height={HEIGHT}
      title={say('Site.Audit.ByDay')}
      summary={stringFormat(say('Site.Audit.InDays'), count(days.reduce((sum, day) => sum + day.Entries, 0)), count(days.length))}
      axis={say('Site.Audit.Day')}
      categories={days.map(day => day.Day.slice(0, 10))}
      series={[{ id: 'entries', name: say('Site.Audit.Entries'), values: days.map(day => day.Entries) }]}
      format={count}
      onSelect={at => onDay(days[at]!.Day.slice(0, 10))}
    />
  );
}
