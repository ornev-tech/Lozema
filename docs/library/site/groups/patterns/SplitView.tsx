/** @jsxImportSource react */
import { formatMoney, matches } from '@lozema/core';
import { Badge, Button, DateText, EmptyState, Field, Icon, PageHeader, showToast, TextInput, useReader } from '@lozema/react';
import { Card, KeyValueList, StatusTracker } from '@lozema/react/content';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { allOrders, statuses } from './orders';
import { PageState, type PatternProps } from './PageState';

/** The list stays beside the open record. Below 992 pixels one of them is shown. */
export function SplitView({ t, state = 'ready' }: PatternProps) {
  const reader = useReader();
  const [words, setWords] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const found = allOrders.filter(({ id, customer }) => matches(words, id, t(...customer)));
  const at = found.findIndex(({ id }) => id === open);
  const order = found[at];
  const show = (id: string) => {
    flushSync(() => setOpen(id));
    detail.current?.focus();
  };
  const close = () => {
    const last = open;
    flushSync(() => setOpen(null));
    list.current?.querySelector<HTMLElement>(`[data-order="${last}"]`)?.focus();
  };
  return (
    <>
      <PageHeader title={t('تجهيز الطلبات', 'Prepare orders')} />
      <PageState t={t} state={state} empty={<EmptyState kind="noData" title={t('لا طلبات للتجهيز', 'No orders to prepare')} />}>
        <div className="pattern-split" data-open={order ? '' : undefined}>
          <div>
            <Field label={t('البحث في الطلبات', 'Search the orders')} className="pattern-find"><TextInput type="search" start={<Icon name="search" />} value={words} onChange={setWords} /></Field>
            {found.length ? (
              <ul ref={list} className="lz-items" aria-label={t('الطلبات', 'Orders')}>
                {found.map(({ id, customer, status }) => (
                  <li key={id} aria-current={id === open || undefined}>
                    {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- its text is the number and the customer */}
                    <button type="button" className="pattern-pick" data-order={id} onClick={() => show(id)}><span className="lz-strong"><bdi className="lz-num">{id}</bdi></span><span className="lz-muted"><bdi>{t(...customer)}</bdi></span></button>
                    <Badge tone={statuses[status].tone}>{t(...statuses[status].name)}</Badge>
                  </li>
                ))}
              </ul>
            ) : <EmptyState kind="noResults" />}
          </div>
          <section ref={detail} tabIndex={-1} aria-label={t('الطلب المفتوح', 'The open order')}>
            {order ? (
              <div className="pattern">
                <div className="pattern-back"><Button icon="back" onClick={close}>{t('كل الطلبات', 'All orders')}</Button></div>
                <Card title={`${t('طلب', 'Order')} ${order.id}`} actions={(
                  <>
                    <Button size="sm" disabled={at === 0} onClick={() => setOpen(found[at - 1]!.id)}>{t('السابق', 'Previous')}</Button>
                    <Button size="sm" disabled={at === found.length - 1} onClick={() => setOpen(found[at + 1]!.id)}>{t('التالي', 'Next')}</Button>
                  </>
                )} footer={<Button variant="main" icon="check" onClick={() => showToast(t('سُجل تجهيز الطلب', 'The order is marked as prepared'))}>{t('تم التجهيز', 'Prepared')}</Button>}>
                  <KeyValueList items={[{ label: t('العميل', 'Customer'), value: t(...order.customer) }, { label: t('التاريخ', 'Date'), value: <DateText value={order.date} /> }, { label: t('الإجمالي', 'Total'), value: <bdi className="lz-num">{formatMoney(order.total, 'SAR', reader)}</bdi> }]} />
                </Card>
                <StatusTracker label={t('سير الطلب', 'Progress of the order')} steps={[
                  { id: 'ordered', label: t('تم الطلب', 'Ordered'), state: 'done' },
                  { id: 'packing', label: t('التجهيز', 'Processing'), state: 'current' },
                  { id: 'shipped', label: t('الشحن', 'Shipping'), state: 'todo' },
                ]} />
              </div>
            ) : <EmptyState kind="noData" title={t('اختر طلبًا من القائمة', 'Choose an order from the list')} />}
          </section>
        </div>
      </PageState>
    </>
  );
}
