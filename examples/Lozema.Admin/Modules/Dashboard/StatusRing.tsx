/** @jsxImportSource react */
import { DonutChart } from '@lozema/react/advanced-charts';
import { say } from '../Shared/page.tsx';

/** A file of its own, loaded when the part stands on the dashboard. */
export default function StatusRing({ counts, names }: { counts: readonly { Status: string; Orders: number }[]; names: Record<string, string> }) {
  return <DonutChart label={say('Site.Dashboard.ByStatus')} parts={counts.map(({ Status, Orders }) => ({ id: Status, name: names[Status] ?? Status, value: Orders })).toSorted((a, b) => b.value - a.value)} />;
}
