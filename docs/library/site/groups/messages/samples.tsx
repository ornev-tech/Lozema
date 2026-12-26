/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Messages from '@lozema/react/messages';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/messages/messages.css';

export const MessageCenter: Sample = ({ t }) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState<number | null>(35);
  const [tab, setTab] = useState('details');
  /* What the server said after the last save. */
  const [answer, setAnswer] = useState<readonly Messages.PageMessage[]>([
    { message: t('يوجد منتج آخر بالباركود نفسه.', 'Another product has the same barcode.'), href: '#product-7', place: t('كرسي مكتب', 'Office chair'), details: t('افتح المنتج الآخر وغيّر الباركود، أو ادمج المنتجين.', 'Open the other product and change its barcode, or join the two.') },
    { tone: 'info', message: t('تُحدَّث الأسعار في المتجر الليلة.', 'The prices in the shop are updated tonight.') },
  ]);
  const messages: Messages.PageMessage[] = [
    ...(name ? [] : [{ message: t('اكتب اسم المنتج.', 'Enter the name of the product.'), fieldId: 'product-name', place: t('عام', 'General') }]),
    ...(price !== null && price < 40 ? [{ tone: 'warning' as const, message: t('السعر أقل من التكلفة.', 'The price is below the cost.'), fieldId: 'product-price', place: t('الأسعار', 'Prices') }] : []),
    ...answer,
  ];
  return (
    <>
      <div className="lz-actions"><Messages.MessageCenter messages={messages} onDismiss={gone => setAnswer(answer.filter(one => one !== gone))} /></div>
      <L.Tabs
        label={t('المنتج', 'Product')} selected={tab} onSelect={setTab}
        items={[
          { id: 'details', label: t('عام', 'General'), content: <L.Field id="product-name" label={t('الاسم', 'Name')} required {...Messages.fieldMessage(messages, 'product-name')}><L.TextInput value={name} onChange={setName} /></L.Field> },
          { id: 'prices', label: t('الأسعار', 'Prices'), content: <L.Field id="product-price" label={t('السعر', 'Price')} {...Messages.fieldMessage(messages, 'product-price')}><L.NumberInput value={price} onChange={setPrice} /></L.Field> },
        ]}
      />
    </>
  );
};
