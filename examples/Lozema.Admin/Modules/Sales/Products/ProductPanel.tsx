/** @jsxImportSource react */
import { formatDate, formatMoney, formatNumber, formatPercent } from '@lozema/core';
import { Callout, SidePanel } from '@lozema/react';
import { MarkToggle } from '@lozema/react/record-marks';
import type { RetrieveResponse } from '@serenity-is/corelib';
import { useEffect, useState, type ReactNode } from 'react';
import { ask, momentText, reader, say } from '../../Shared/page.tsx';
import { categoryOf, StockText } from './ProductsGrid.tsx';
import { hasMark } from './rowMarks.tsx';
import { StatusBadge } from './StatusBadge.tsx';
import { CURRENCY, nameIn, type PageData, type Product } from './products.ts';

const number = (value: number) => <span className="lz-num">{formatNumber(value, reader)}</span>;

const KINDS = ['favorite', 'flag'] as const;

/** One product beside the list. The page loads it when one is opened. */
export default function ProductPanel({ page, id, onMarked, onClose }: { page: PageData; id: number; onMarked: () => void; onClose: () => void }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let isHere = true;
    ask<RetrieveResponse<Product>>('Sales/Product/Retrieve', { EntityId: id }).then(({ Entity }) => { if (isHere) setProduct(Entity!); }, (error: Error) => { if (isHere) setProblem(error.message); });
    return () => { isHere = false; };
  }, [id]);
  const mark = async (kind: 'flag' | 'favorite', on: boolean) => {
    await ask('Marks/RecordMark/Set', { Subject: 'product', Id: id, Kind: kind, On: on });
    setProduct(now => now && { ...now, Marks: KINDS.filter(each => (each === kind ? on : hasMark(now, each))).join(',') });
    onMarked();
  };
  const facts: [string, ReactNode][] = product ? [
    ['Code', <span key="code" className="lz-num" dir="ltr">{product.Code}</span>],
    ['ArabicName', <bdi key="ar" lang="ar">{product.ArabicName}</bdi>],
    ['EnglishName', product.EnglishName ? <bdi key="en" lang="en">{product.EnglishName}</bdi> : null],
    ['CategoryId', <bdi key="category">{categoryOf(product)}</bdi>],
    ['Status', <StatusBadge key="status" page={page} status={product.Status} />],
    ['Price', <span key="price" className="lz-num">{formatMoney(product.Price, CURRENCY, reader)}</span>],
    ['Cost', product.Cost === undefined ? null : <span key="cost" className="lz-num">{formatMoney(product.Cost, CURRENCY, reader)}</span>],
    ['TaxRate', product.TaxRate ? <span key="tax" className="lz-num">{formatPercent(product.TaxRate / 100, reader)}</span> : say('Site.Products.Exempt')],
    ['Available', <StockText key="available" page={page} product={product} />],
    ['Stock', number(product.Stock)],
    ['Reserved', number(product.Reserved)],
    ['LowStockLimit', product.LowStockLimit === undefined ? null : number(product.LowStockLimit)],
    ['AvailableSince', product.AvailableSince ? <span key="since" className="lz-num">{formatDate(product.AvailableSince.slice(0, 10), reader)}</span> : null],
    ['Note', product.Note ? <bdi key="note">{product.Note}</bdi> : null],
    ['LastChanged', <span key="changed"><span className="lz-num lz-ltr">{momentText(product.LastChanged)}</span>{product.LastChangedBy ? <> · <bdi>{product.LastChangedBy}</bdi></> : null}</span>],
  ] : [];
  return (
    <SidePanel open title={product ? nameIn(reader.language, product) : say('Site.Products.Product')} onClose={onClose}
      footer={page.MayEdit ? <a className="lz-btn lz-btn-main" href={`products/${id}`}>{say('Site.Products.Edit')}</a> : undefined}>
      {problem ? <Callout tone="danger" title={problem} announce /> : null}
      {product ? <div className="host-line">{KINDS.map(kind => <MarkToggle key={kind} kind={kind} on={hasMark(product, kind)} onChange={on => mark(kind, on)} />)}</div> : null}
      <dl className="host-facts">{facts.filter(([, value]) => value !== null).map(([field, value]) => <div key={field}><dt>{say(`Db.Sales.Product.${field}`)}</dt><dd>{value}</dd></div>)}</dl>
    </SidePanel>
  );
}
