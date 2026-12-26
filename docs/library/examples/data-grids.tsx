/** @jsxImportSource react */
/* The data grid and the lists made of it, for the pictures. Their page also has the scripts of the admin framework, and the server is played in the page. */
import { useEffect } from 'react';
import { DataGrid, GridCards, GridDetails, GridEditing, GridSelection, GridTotals, LongGrid, TreeGrid } from '../site/groups/grid/samples';
import type { Example } from './main';

/** Presses, one after the other, what a picture needs open or chosen. A list draws its rows more than once at the start, so each press waits until it rests. */
function Presses({ on }: { on: string[] }) {
  useEffect(() => {
    const left = [...on];
    let timer = 0;
    const press = () => {
      const next = document.querySelector<HTMLElement>(left[0]!);
      if (!next) return;
      left.shift();
      next.click();
      if (!left.length) watch.disconnect();
    };
    const watch = new MutationObserver(() => { clearTimeout(timer); timer = window.setTimeout(press, 100); });
    watch.observe(document.body, { childList: true, subtree: true });
    return () => { watch.disconnect(); clearTimeout(timer); };
  }, [on]);
  return null;
}
const box = (row: number) => `.slick-row[role]:nth-child(${row}) .select-item:not(.checked)`;
const chosen = [box(2), box(4)];
const opened = ['.slick-row[role] [aria-expanded="false"]'];

/** By the name of the example, as it stands in tests/visual/scenes.mjs. */
export const dataGrids: Record<string, Example> = {
  'data-grid': t => <DataGrid t={t} values={{ boxes: true, details: true, totals: 'all' }} />,
  'grid-selection': t => <><GridSelection t={t} values={{}} /><Presses on={chosen} /></>,
  'grid-totals': t => <GridTotals t={t} values={{ groups: true, totals: 'page', rows: '5' }} />,
  'grid-details': t => <><GridDetails t={t} values={{}} /><Presses on={opened} /></>,
  'grid-cards': t => <GridCards t={t} values={{ boxes: true, rows: '5' }} />,
  'long-grid': t => <LongGrid t={t} values={{ rows: '10000' }} />,
  'grid-editing': t => <GridEditing t={t} values={{ locked: true }} />,
  'tree-grid': t => <TreeGrid t={t} values={{}} />,
};
