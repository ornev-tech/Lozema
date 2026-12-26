/** @jsxImportSource react */
import { shownRows } from '@lozema/bridge/list-parts';
import { showToast } from '@lozema/react';
import { ExportDialog, type ExportChoice, type ExportDialogProps } from '@lozema/react/grid-panels';
import { stringFormat, type ListRequest, type ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useEffectEvent, useState } from 'react';
import { download } from './download.ts';
import type { PanelsGrid } from './ListPanels.tsx';
import { ask, say, zone } from './page.tsx';

/* A file of its own: a list opens without it, and it comes when somebody asks for a file. */
interface Columns extends ServiceResponse { Columns: { Id: string; Title: string }[]; CanTotal: boolean; Most: number }
export interface ExportProps { service: string; request: () => ListRequest; grid?: PanelsGrid | undefined; chosen?: (() => readonly (number | string)[]) | undefined }
/** The most records that ListExport.cs takes one by one. */
const MOST_CHOSEN = 1000;

/** Asks which rows and columns go into the file, and downloads it. */
export function ExportList({ service, request, grid, chosen, onClose }: ExportProps & { onClose: () => void }) {
  const [dialog, setDialog] = useState<Omit<ExportDialogProps, 'open' | 'onClose' | 'onExport'> | null>(null);
  const shown = grid ? shownRows(grid) : null;
  const ids = chosen?.() ?? [];
  /* What the list shows is asked for once, when the dialog opens. */
  const start = useEffectEvent(() => {
    ask<Columns>(`${service}Columns`, {}).then(({ Columns: all, CanTotal, Most }) => {
      const now = shown?.columns.map(id => grid!.conditionOf(id)) ?? [];
      const known = [...new Set(now)].filter(id => all.some(one => one.Id === id));
      setDialog({
        columns: all.map(one => ({ id: one.Id, title: one.Title })), shown: known.length ? known : all.map(one => one.Id), canTotal: CanTotal, most: Most,
        rows: { ...(chosen && ids.length <= MOST_CHOSEN ? { chosen: ids.length } : {}), ...(shown?.page.take ? { page: shown.page.count } : {}), all: shown?.total ?? 0 },
      });
    }, (error: unknown) => { showToast((error as Error).message, { tone: 'danger' }); onClose(); });
  });
  useEffect(() => start(), []);
  const save = async (choice: ExportChoice, signal: AbortSignal) => {
    const part = choice.rows === 'page' ? { Skip: shown!.page.skip, Take: shown!.page.take } : choice.rows === 'chosen' ? { Chosen: ids.map(String) } : {};
    const name = await download(service, { ...request(), ...part, Columns: choice.columns, HasTotals: choice.hasTotals, Format: choice.format, TimeZone: zone }, signal);
    showToast(stringFormat(say('Site.Export.Done'), name));
  };
  return dialog ? <ExportDialog open {...dialog} onExport={save} onClose={onClose} /> : null;
}
