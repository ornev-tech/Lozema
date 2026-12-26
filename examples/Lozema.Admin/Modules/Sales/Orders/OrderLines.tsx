/** @jsxImportSource react */
import { formatMoney, formatNumber } from '@lozema/core';
import { SimpleTable, type TableColumn } from '@lozema/react/simple-table';
import { stringFormat, type RetrieveResponse } from '@serenity-is/corelib';
import { createRoot } from 'react-dom/client';
import { ask, inPage, reader, say } from '../../Shared/page.tsx';
import { styleOf } from '../../Shared/styleOf.ts';
import { CURRENCY, lineTotal, productName, type Order, type OrderLine } from './orders.ts';

const money = (amount: number) => formatMoney(amount, CURRENCY, reader);
const nameOf = (line: OrderLine): string => productName(line, reader.language) ?? say('Site.Orders.DeletedProduct');
const columns: readonly TableColumn<OrderLine>[] = [
  { id: 'product', title: say('Site.Orders.Product'), value: nameOf, cell: line => <bdi>{nameOf(line)}</bdi> },
  { id: 'price', title: say('Db.Sales.OrderLine.Price'), number: true, value: line => line.Price, cell: line => money(line.Price) },
  { id: 'quantity', title: say('Db.Sales.OrderLine.Quantity'), number: true, value: line => line.Quantity, cell: line => formatNumber(line.Quantity, reader) },
  { id: 'total', title: say('Site.Orders.LineTotal'), number: true, value: lineTotal, cell: line => money(lineTotal(line)) },
];

/** The products of an order, read when somebody asks for them. */
export async function showLines(id: number, place: HTMLElement, signal: AbortSignal): Promise<void> {
  const [{ Entity }] = await Promise.all([ask<RetrieveResponse<Order>>('Sales/Order/Retrieve', { EntityId: id }), styleOf('lines-style')]);
  if (signal.aborted) return;
  const root = createRoot(place);
  signal.addEventListener('abort', () => root.unmount());
  root.render(inPage(<SimpleTable label={stringFormat(say('Site.Orders.ShowLines'), id)} columns={columns} rows={Entity?.Lines ?? []} rowId={line => String(line.OrderLineId)} rowName={nameOf} />));
}
