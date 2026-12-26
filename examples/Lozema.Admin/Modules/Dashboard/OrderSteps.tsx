/** @jsxImportSource react */
import { FunnelChart } from '@lozema/react/advanced-charts';
import { say } from '../Shared/page.tsx';
import type { ProgressResponse } from './dashboard.ts';

/** A file of its own, loaded when the part stands on the dashboard. */
export default function OrderSteps({ progress, names }: { progress: ProgressResponse; names: Record<string, string> }) {
  const { Placed, Confirmed, Packing, Shipped, Delivered } = progress;
  return (
    <FunnelChart label={say('Site.Dashboard.Progress')} behind={say('Site.Dashboard.NotYet')} steps={[
      { id: 'placed', name: say('Site.Dashboard.Placed'), value: Placed }, { id: 'confirmed', name: names['confirmed']!, value: Confirmed }, { id: 'packing', name: names['packing']!, value: Packing },
      { id: 'shipped', name: names['shipped']!, value: Shipped }, { id: 'done', name: names['done']!, value: Delivered },
    ]} />
  );
}
