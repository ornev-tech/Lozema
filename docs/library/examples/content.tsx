/** @jsxImportSource react */
import { Badge, Button, DateText, Icon, LozemaProvider, showToast, Toasts, ValueChange } from '@lozema/react';
import { Accordion, ActivityFeed, Avatar, Card, ItemList, KeyValueList, Person, StatusTracker, type ActivityEntry } from '@lozema/react/content';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const NOW = '2026-12-22T12:00:00Z';

function Feed({ t }: { t: Words }) {
  const [hasOlder, setOlder] = useState(false);
  const entries: ActivityEntry[] = [
    { id: '1', time: '2026-12-22T11:55:00Z', actor: t('سارة أحمد', 'Sara Ahmed'), text: t('غيّرت سارة أحمد حالة الطلب', 'Sara Ahmed changed the status of the order'), detail: <ValueChange before={t('قيد التجهيز', 'Packing')} after={t('في الطريق', 'On the way')} /> },
    { id: '2', time: '2026-12-22T09:00:00Z', actor: t('خالد الفارس', 'Khaled Al-Faris'), text: t('أضاف خالد الفارس ملاحظة', 'Khaled Al-Faris added a note') },
    { id: '3', time: '2026-12-21T08:00:00Z', icon: 'refresh', text: t('حُدّث السعر من النظام', 'The price was updated by the system') },
  ];
  if (hasOlder) entries.push({ id: '4', time: '2026-12-12T08:00:00Z', icon: 'plus', text: t('أُنشئ الطلب', 'The order was created') });
  return <ActivityFeed byDay entries={entries} onMore={hasOlder ? undefined : () => setOlder(true)} />;
}

export const content: Example = t => (
  <LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ now: NOW, timeZone: 'Asia/Riyadh' }}>
    <h1>{t('الطلب 11077', 'Order 11077')}</h1>
    <div className="lib-cards">
      <Card title={t('سير الطلب', 'Progress of the order')}>
        <StatusTracker
          label={t('سير الطلب 11077', 'Progress of order 11077')}
          steps={[
            { id: 'new', label: t('تم الطلب', 'Ordered'), date: <DateText value="2026-12-18" />, state: 'done' },
            { id: 'pack', label: t('التجهيز', 'Packed'), date: <DateText value="2026-12-20" />, state: 'done' },
            { id: 'ship', label: t('الشحن', 'Shipped'), date: <DateText value="2026-12-21" />, state: 'late' },
            { id: 'end', label: t('التسليم', 'Delivered'), state: 'todo' },
          ]}
        />
      </Card>
      <Card title={t('العميل', 'Customer')} href="#customer" actions={<Badge tone="success">{t('نشط', 'Active')}</Badge>} footer={<Button size="sm" onClick={() => showToast(t('أُرسلت الرسالة', 'The message was sent'))}>{t('إرسال رسالة', 'Send a message')}</Button>}>
        <KeyValueList items={[{ label: t('الاسم', 'Name'), value: t('شركة النور للتجارة', 'Al Noor Trading') }, { label: t('الهاتف', 'Phone'), value: '+966 11 234 5678', ltr: true }, { label: t('الرقم الضريبي', 'Tax number'), hint: t('مطلوب للفاتورة', 'Needed for the invoice') }]} />
      </Card>
      <Card title={t('المنتجات', 'Products')} tone="warning">
        <ItemList
          label={t('منتجات الطلب', 'Products of the order')}
          current="2"
          items={[
            { id: '1', media: <Icon name="box" />, title: t('كرسي مكتب', 'Office chair'), href: '#p1', text: <bdi className="lz-num lz-ltr">FU-1007</bdi>, value: <bdi className="lz-num">2</bdi> },
            { id: '2', media: <Icon name="box" />, title: t('مكتب خشبي', 'Wooden desk'), href: '#p2', text: t('بقيت قطعة واحدة', 'One is left'), value: <bdi className="lz-num">1</bdi> },
          ]}
        />
      </Card>
      <Card title={t('الفريق', 'Team')}>
        <ItemList items={[{ id: 'a', title: t('مسؤولة الطلب', 'Responsible'), value: <Person name={t('سارة أحمد', 'Sara Ahmed')} detail={t('مبيعات', 'Sales')} href="#sara" /> }, { id: 'b', title: t('أنشأه', 'Created by'), value: <Person name={t('عمر حسن', 'Omar Hassan')} href="#omar" gone /> }]} />
        <p><Avatar name="Blue Harbor" size="lg" image="data:image/png;base64,AA" alone /></p>
      </Card>
      <Card title={t('ما حدث', 'Activity')}>
        <Feed t={t} />
      </Card>
      <Card title={t('أسئلة شائعة', 'Common questions')}>
        <Accordion single items={[{ id: 'back', title: t('سياسة الإرجاع', 'Return policy'), open: true, content: t('يمكن الإرجاع خلال 14 يومًا.', 'Returns are possible for 14 days.') }, { id: 'pay', title: t('طرق الدفع', 'Payment methods'), content: t('تحويل بنكي أو بطاقة.', 'Bank transfer or card.') }]} />
      </Card>
    </div>
    <Toasts />
  </LozemaProvider>
);

/* Long and mixed texts, one without any space. */
export const contentLong: Example = t => {
  const long = t('مؤسسة عبدالرحمن بن عبدالعزيز الشمري وأولاده للتجارة والمقاولات والاستيراد International Trading & Contracting Co. (Riyadh)', 'International Trading & Contracting Company of Abdulrahman Al-Shammari and Sons مؤسسة الشمري وأولاده (Riyadh)');
  const solid = 'ORD-2026-12-22-ABCDEFGHIJKLMNOPQRSTUVWXYZ-0123456789-abcdefghijklmnopqrstuvwxyz';
  return (
    <LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ now: NOW, timeZone: 'Asia/Riyadh' }}>
      <h1>{t('نصوص طويلة', 'Long texts')}</h1>
      <div className="lib-cards">
        <Card title={long} href="#long" actions={<Badge>{t('جديد', 'New')}</Badge>}>
          <KeyValueList items={[{ label: t('المرجع', 'Reference'), value: solid, ltr: true }, { label: long, value: long }]} />
          <KeyValueList layout="grid" items={[{ label: t('المرجع', 'Reference'), value: solid, ltr: true }, { label: t('الاسم', 'Name'), value: long }]} />
        </Card>
        <Card title={solid}>
          <ItemList items={[{ id: '1', media: <Avatar name={long} />, title: long, href: '#1', text: solid, value: <Person name={long} detail={solid} /> }]} />
          <ActivityFeed entries={[{ id: '1', time: '2026-12-22T11:00:00Z', actor: long, text: long, detail: solid }]} />
          <StatusTracker label={t('السير', 'Progress')} steps={[{ id: '1', label: solid, state: 'done' }, { id: '2', label: long, state: 'current' }]} />
          <Accordion items={[{ id: '1', title: long, open: true, content: solid }]} />
        </Card>
      </div>
    </LozemaProvider>
  );
};
