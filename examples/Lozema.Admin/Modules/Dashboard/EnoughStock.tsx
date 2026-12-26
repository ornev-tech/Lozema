/** @jsxImportSource react */
import { GaugeChart } from '@lozema/react/advanced-charts';
import { say } from '../Shared/page.tsx';

/** A file of its own, loaded when the part stands on the dashboard. Nobody has said how many are too few, so it judges nothing. */
export default function EnoughStock({ enough, active }: { enough: number; active: number }) {
  return <GaugeChart label={say('Site.Dashboard.OfActive')} value={enough} max={active} />;
}
