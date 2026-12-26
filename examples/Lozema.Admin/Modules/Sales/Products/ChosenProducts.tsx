/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Button, Callout, ConfirmDialog, MenuButton, showToast } from '@lozema/react';
import { ChosenBar, ChosenProblems, RowMenu } from '@lozema/react/grid-panels';
import { chooseWithArrows } from '@lozema/bridge/list-keys';
import { hearRowMenu, type RowPress } from '@lozema/bridge/list-parts';
import { stringFormat, type ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useState } from 'react';
import { ask, reader, say } from '../../Shared/page.tsx';
import { MOST_CHOSEN, type Chosen, type ProductsGrid } from './ProductsGrid.tsx';
import { inParts, nameIn, undoOf, type Failure, type PageData, type Product, type StatusChange } from './products.ts';

interface Changed extends ServiceResponse { Changed: StatusChange[]; Failed: Failure[] }
interface Deleted extends ServiceResponse { Deleted: number[]; Failed: Failure[] }
const counted = (key: string, count: number) => stringFormat(say(`Site.Products.${key}`), formatNumber(count, reader));

/** What can be done with the chosen products or with the one under a right press, and what came of it. */
export default function ChosenProducts({ page, grid, chosen: { count, onPage }, onOpen }: { page: PageData; grid: ProductsGrid; chosen: Chosen; onOpen: (product: Product) => void }) {
  const [failed, setFailed] = useState<Failure[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  /** Those that the person is asked about before they are deleted. */
  const [leaving, setLeaving] = useState<number[] | null>(null);
  const [pressed, setPressed] = useState<RowPress<Product> | null>(null);
  useEffect(() => hearRowMenu<Product>(grid, setPressed), [grid]);
  useEffect(() => chooseWithArrows(grid, grid.selection), [grid]);

  /** What was chosen stays chosen after an action on another row. */
  const settle = (ids: readonly number[]) => {
    const chosen = new Set(grid.chosen);
    if (ids.some(id => chosen.has(id))) grid.chooseNone(); else grid.refresh();
  };
  /* When a later part fails, the parts before it are saved. So what was done is always told. */
  const setStatus = async (changes: StatusChange[], isUndo = false) => {
    setProgress({ done: 0, of: changes.length });
    setProblem(null);
    const done: StatusChange[] = [];
    const refused: Failure[] = [];
    try {
      for (const part of inParts(changes)) {
        const answer = await ask<Changed>('Sales/Product/SetStatus', { Changes: part });
        done.push(...answer.Changed);
        refused.push(...answer.Failed);
        setProgress(now => now && { ...now, done: now.done + part.length });
      }
    } catch (error) {
      setProblem((error as Error).message);
    }
    setFailed(refused);
    setProgress(null);
    settle(changes.map(one => one.ProductId));
    if (done.length) showToast(counted('Changed', done.length), isUndo ? {} : { action: { text: say('Site.Orders.Undo'), run: () => void setStatus(undoOf(done), true) } });
    else if (!refused.length) showToast(say('Site.Products.NothingChanged'), { tone: 'info' });
  };
  const remove = async () => {
    const gone: number[] = [];
    const refused: Failure[] = [];
    try {
      for (const part of inParts(leaving!)) {
        const answer = await ask<Deleted>('Sales/Product/Delete', { ProductIds: part });
        gone.push(...answer.Deleted);
        refused.push(...answer.Failed);
      }
    } finally {
      setFailed(refused);
      if (gone.length) showToast(counted('Deleted', gone.length));
      settle(leaving!);
    }
    setLeaving(null);
  };

  const statusItems = (ids: () => readonly number[], now?: string) => Object.entries(page.Statuses).filter(([status]) => status !== now).map(([status, text]) => ({ text, onSelect: () => void setStatus(ids().map(id => ({ ProductId: id, Status: status }))) }));
  const row = pressed?.row;

  return (
    <>
      <ChosenBar count={count} scope={count === grid.total ? 'all' : count > onPage ? 'several' : 'page'} total={grid.total} onAll={grid.total <= MOST_CHOSEN ? () => { grid.chooseAll().catch((error: unknown) => setProblem((error as Error).message)); } : undefined} onNone={() => grid.chooseNone()} progress={progress}>
        {page.MayEdit ? <MenuButton label={say('Site.Products.SetStatus')} items={statusItems(() => grid.chosen)} /> : null}
        {page.MayDelete ? <Button variant="danger" onClick={() => setLeaving(grid.chosen)}>{say('Site.Products.Delete')}</Button> : null}
      </ChosenBar>
      {problem ? <Callout tone="danger" title={problem} onClose={() => setProblem(null)} announce /> : null}
      <ChosenProblems problems={failed.map(one => ({ id: one.ProductId, name: nameIn(reader.language, one) || String(one.ProductId), message: one.Message }))} onClose={() => setFailed([])} />
      <ConfirmDialog open={leaving !== null} danger title={counted('DeleteQuestion', leaving?.length ?? 0)} confirmText={say('Site.Products.Delete')} cancelText={say('Site.Products.Keep')} onCancel={() => setLeaving(null)} onConfirm={remove}>
        {say('Site.Products.DeleteMeaning')}
      </ConfirmDialog>
      {pressed && row ? (
        <RowMenu key={row.ProductId} label={nameIn(reader.language, row)} at={pressed.at} onClose={isDone => { setPressed(null); if (isDone) pressed.back(); }} items={[
          { text: say('Site.Products.Open'), onSelect: () => onOpen(row) },
          ...(page.MayEdit ? [{ text: say('Site.Products.SetStatus'), items: statusItems(() => [row.ProductId], row.Status) }] : []),
          ...(page.MayDelete ? [{ text: say('Site.Products.Delete'), danger: true, onSelect: () => setLeaving([row.ProductId]) }] : []),
        ]} />
      ) : null}
    </>
  );
}
