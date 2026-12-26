/** @jsxImportSource react */
import { Button, LozemaProvider } from '@lozema/react';
import { CommentThread, HoverCard, ImageViewer, SessionNotice, TreeView, type Comment, type TreeNode } from '@lozema/react/advanced-records';
import { Card, KeyValueList } from '@lozema/react/content';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const picture = (color: string) => `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="600"%3E%3Crect width="800" height="600" fill="%23${color}"/%3E%3Ccircle cx="400" cy="300" r="180" fill="white"/%3E%3C/svg%3E`;

function Categories({ t }: { t: Words }) {
  const [chosen, setChosen] = useState<string | null>('office');
  const [tries, setTries] = useState(0);
  const nodes: TreeNode[] = [
    { id: 'furniture', text: t('أثاث', 'Furniture'), icon: 'box', nodes: [{ id: 'chairs', text: t('كراسي', 'Chairs'), note: '40', nodes: [{ id: 'office', text: t('كراسي مكتب', 'Office chairs'), note: '25' }, { id: 'red', text: 'Haly Red', note: '15' }] }, { id: 'desks', text: t('مكاتب', 'Desks'), note: '12' }] },
    { id: 'lamps', text: t('إضاءة', 'Lamps'), icon: 'box', more: true },
    { id: 'archive', text: t('أرشيف', 'Archive'), icon: 'lock', more: true },
  ];
  /* The archive fails the first time. */
  const load = async (node: TreeNode) => {
    await wait(50);
    if (node.id === 'archive') {
      setTries(tries + 1);
      if (!tries) throw new Error('offline');
      return [];
    }
    return [{ id: 'desk-lamps', text: t('مصابيح مكتب', 'Desk lamps'), note: '7' }];
  };
  return (
    <Card title={t('التصنيفات', 'Categories')}>
      <TreeView label={t('التصنيفات', 'Categories')} nodes={nodes} selected={chosen} onSelect={setChosen} onLoad={load} />
      <output data-chosen={chosen} />
    </Card>
  );
}

function Comments({ t }: { t: Words }) {
  const people = [{ id: 'mona', name: 'Mona Ali' }, { id: 'sami', name: t('سامي عمر', 'Sami Omar') }, { id: 'mo', name: 'Mona' }];
  const [comments, setComments] = useState<Comment[]>([
    { id: '1', author: { name: 'Mona Ali' }, at: '2026-12-22T07:00:00Z', text: t('هل وصلت الشحنة؟ @سامي عمر\nالعميل ينتظر.', 'Has the shipment arrived? @Sami Omar\nThe customer is waiting.'), replies: [{ id: '2', author: { name: t('سامي عمر', 'Sami Omar') }, at: '2026-12-22T08:00:00Z', text: t('نعم، <b>اليوم</b>.', 'Yes, <b>today</b>.'), own: true, edited: true }] },
  ]);
  const [sent, setSent] = useState('');
  return (
    <Card title={t('التعليقات', 'Comments')}>
      <CommentThread
        comments={comments}
        people={people}
        maxLength={200}
        onAdd={async ({ text, replyTo, mentions }) => {
          await wait(20);
          if (text.includes('offline')) throw new Error('offline');
          setSent(`${replyTo ?? '-'} ${mentions.join(',')}`);
          const added: Comment = { id: String(Math.random()), author: { name: t('سامي عمر', 'Sami Omar') }, at: '2026-12-22T08:15:00Z', text, own: true };
          setComments(now => (replyTo ? now.map(one => (one.id === replyTo ? { ...one, replies: [...(one.replies ?? []), added] } : one)) : [...now, added]));
        }}
        onEdit={async (id, { text }) => {
          await wait(20);
          const change = (one: Comment): Comment => (one.id === id ? { ...one, text, edited: true } : { ...one, replies: one.replies?.map(change) });
          setComments(now => now.map(change));
        }}
      />
      <output data-sent={sent} />
    </Card>
  );
}

function Pictures({ t, start = null }: { t: Words; start?: string | null }) {
  const [open, setOpen] = useState(start);
  const images = [
    { id: 'front', src: picture('2f7d8c'), text: t('الكرسي من الأمام', 'The chair from the front') },
    { id: 'side', src: picture('8c5a2f'), text: 'Haly Red, side', file: '#original' },
    { id: 'lost', src: 'data:image/png;base64,AAAA', text: t('صورة تالفة', 'A broken image') },
  ];
  return (
    <>
      <Button onClick={() => setOpen('front')}>{t('عرض الصور', 'Show the images')}</Button>
      <ImageViewer title={t('كرسي مكتب', 'Office chair')} images={images} open={open} onOpen={setOpen} />
    </>
  );
}

let loads = 0;
export const advancedRecords: Example = t => (
  <LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ now: '2026-12-22T08:15:00Z', timeZone: 'Africa/Cairo' }}>
    <h1>{t('سجلات متقدمة', 'Advanced records')}</h1>
    <div className="lib-cards">
      <Categories t={t} />
      <Comments t={t} />
      <Card title={t('العميل', 'Customer')}>
        <p>
          {t('الطلب 1042 للعميل', 'Order 1042 for')}{' '}
          <HoverCard href="#customer" load={async () => {
            loads += 1;
            await wait(50);
            return <><strong><bdi>Mona Ali</bdi></strong><KeyValueList items={[{ label: t('الطلبات', 'Orders'), value: '12' }, { label: t('المرات', 'Loads'), value: String(loads) }]} /></>;
          }}>Mona Ali</HoverCard>
        </p>
        <Pictures t={t} />
      </Card>
    </div>
  </LozemaProvider>
);
export const viewerOpen: Example = t => <><h1>{t('الصور', 'Images')}</h1><Pictures t={t} start="front" /></>;

function Session({ t, seconds }: { t: Words; seconds: number }) {
  const [endsAt, setEndsAt] = useState(() => new Date(Date.now() + seconds * 1000).toISOString());
  const [tries, setTries] = useState(0);
  const [isOut, setOut] = useState(false);
  return (
    <>
      <h1>{t('الجلسة', 'Session')}</h1>
      <SessionNotice endsAt={endsAt} signInHref="#sign-in" onLeave={() => setOut(true)} onStay={async () => {
        setTries(tries + 1);
        if (!tries) throw new Error('offline');
        setEndsAt(new Date(Date.now() + 1_800_000).toISOString());
      }} />
      <output data-out={isOut} />
    </>
  );
}
export const sessionSoon: Example = t => <Session t={t} seconds={180} />;
export const sessionOver: Example = t => <Session t={t} seconds={-5} />;
