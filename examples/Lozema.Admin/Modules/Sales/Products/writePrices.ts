import { editCells, type List, type RowChange, type RowProblem } from '@lozema/bridge/rows';
import { formatMoney } from '@lozema/core';
import { stringFormat, type RetrieveResponse } from '@serenity-is/corelib';
import { ask, reader, Refusal, say } from '../../Shared/page.tsx';
import { CURRENCY, type Product } from './products.ts';

/** The most that the database keeps. */
const LARGEST = 9_999_999_999.99;
const read = async (id: unknown) => (await ask<RetrieveResponse<Product>>('Sales/Product/Retrieve', { EntityId: id })).Entity!;

/** Each price is saved on its own, so one that the server refuses does not hold up the others. */
async function save(changes: readonly RowChange[]): Promise<RowProblem[]> {
  const problems: RowProblem[] = [];
  for (const { id, item, values } of changes) {
    try {
      await ask('Sales/Product/Update', { EntityId: id, Entity: { Price: values['Price'], Version: item['Version'] } });
      Object.assign(item, await read(id));
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      let { message } = error;
      if (error.code === 'ConcurrencyConflict') {
        /* The typed price stays, and the reader decides with the other one in sight. */
        const now = await read(id);
        item['Version'] = now.Version;
        message = stringFormat(say('Site.Products.PriceNow'), formatMoney(now.Price, CURRENCY, reader));
      }
      problems.push({ id, field: 'Price', message });
    }
  }
  return problems;
}

/** Prices are written in the list, for many products at once. */
export const writePrices = (list: List) =>
  editCells(list, { columns: { Price: { kind: 'number', required: true, decimals: 2, min: 0.01, max: LARGEST } }, onSave: save });
