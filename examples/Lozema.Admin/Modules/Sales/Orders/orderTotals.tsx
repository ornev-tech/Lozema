/** @jsxImportSource react */
import { ratio, showSummaries, type Figure, type Summary } from '@lozema/bridge/list-summaries';
import { formatMoney, formatNumber } from '@lozema/core';
import { serviceCall, stringFormat, type ListRequest, type ServiceResponse } from '@serenity-is/corelib';
import { drawn, reader, say } from '../../Shared/page.tsx';
import type { OrdersGrid } from './OrdersGrid.tsx';
import { CURRENCY } from './orders.ts';

/** Written by the class of the same name in OrderEndpoint.cs. */
interface OrderSum extends ServiceResponse { Total: number; Average: number | null; Smallest: number | null; Largest: number | null; Lines: number; AverageLines: number | null; FewestLines: number | null; MostLines: number | null }
const kinds = (format: (value: Figure) => Node): Record<string, Summary> => ({
  sum: { name: say('Site.Totals.Sum'), of: 'sum', format },
  average: { name: say('Site.Totals.Average'), of: 'average', format },
  min: { name: say('Site.Totals.Smallest'), of: 'min', format },
  max: { name: say('Site.Totals.Largest'), of: 'max', format },
});
const money = (value: Figure) => drawn(<span className="lz-num">{formatMoney(Number(value), CURRENCY, reader)}</span>);
const count = (value: Figure) => drawn(<span className="lz-num">{formatNumber(Number(value), reader, { maximumFractionDigits: 1 })}</span>);

/** The numbers below the list of orders. The server counts all results. Each person chooses which number stands below a column, and finds it there the next time. */
export function showOrderTotals(list: OrdersGrid, request: () => ListRequest): () => void {
  /* The list may still be loading when this begins, and tells it when it has: the answer on its way serves both. */
  let waiting: { asked: string; answer: Promise<OrderSum> } | null = null;
  const sumOf = (what: ListRequest): Promise<OrderSum> => {
    const asked = JSON.stringify(what);
    if (waiting?.asked === asked) return waiting.answer;
    const mine = { asked, answer: Promise.resolve(serviceCall<OrderSum>({ service: 'Sales/Order/Sum', request: what, errorMode: 'none' })) };
    waiting = mine;
    const done = () => { if (waiting === mine) waiting = null; };
    mine.answer.then(done, done);
    return mine.answer;
  };
  return showSummaries(list, {
    label: say('Site.Totals.All'),
    choose: column => stringFormat(say('Site.Totals.Choose'), column),
    columns: {
      LineCount: kinds(count),
      Total: { ...kinds(money), perItem: { name: say('Site.Orders.PerItem'), of: get => ratio(get('sum', 'Total'), get('sum', 'LineCount')), format: money } },
    },
    chosen: list.wantedSummaries,
    onChoose: chosen => list.keepSummaries(chosen),
    read: async () => {
      const sum = await sumOf(request());
      return {
        Total: { sum: sum.Total, average: sum.Average, min: sum.Smallest, max: sum.Largest },
        LineCount: { sum: sum.Lines, average: sum.AverageLines, min: sum.FewestLines, max: sum.MostLines },
      };
    },
  });
}
