/** @jsxImportSource react */
import { Badge, Button, CloseButton, Combobox, ConfirmDialog, DatePicker, Dialog, Field, RecordPanel, showToast, SidePanel, TextInput, Toasts, useAddress } from '@lozema/react';
import { useState } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

function EditCategory({ t, open, onClose }: { t: Words; open: boolean; onClose: () => void }) {
  const saved = t('الكراسي', 'Chairs');
  const [name, setName] = useState(saved);
  const [parent, setParent] = useState<string | null>('home');
  const [start, setStart] = useState<string | null>('2026-12-22');
  const close = () => {
    setName(saved);
    onClose();
  };
  return (
    <Dialog
      open={open}
      title={t('تعديل التصنيف', 'Edit category')}
      dirty={name !== saved}
      onClose={close}
      onSubmit={() => {
        close();
        showToast(t('حُفظ التصنيف', 'The category was saved'));
      }}
      footer={(
        <>
          <Button variant="main" type="submit">{t('حفظ', 'Save')}</Button>
          <CloseButton />
          <Button variant="quiet" onClick={() => showToast(t('نُسخ الرابط', 'The link was copied'), { duration: Infinity })}>{t('نسخ الرابط', 'Copy the link')}</Button>
        </>
      )}
    >
      <div className="lib-form">
        <Field label={t('الاسم', 'Name')} required>
          <TextInput value={name} onChange={setName} />
        </Field>
        <Field label={t('يتبع', 'Part of')}>
          <Combobox value={parent} onChange={setParent} items={[{ value: 'home', text: t('أثاث المنزل', 'Home furniture') }, { value: 'office', text: t('أثاث المكتب', 'Office furniture') }]} />
        </Field>
        <Field label={t('يبدأ في', 'Starts on')}>
          <DatePicker value={start} onChange={setStart} />
        </Field>
      </div>
    </Dialog>
  );
}

function Customer({ t, open, isPinned = false, onClose }: { t: Words; open: boolean; isPinned?: boolean; onClose: () => void }) {
  const [pinned, setPinned] = useState(isPinned);
  return (
    <SidePanel open={open} title={t('تفاصيل العميل', 'Customer details')} pinned={pinned} onPin={setPinned} onClose={onClose} footer={<CloseButton>{t('تم', 'Done')}</CloseButton>}>
      <p>{t('شركة النور للتجارة', 'Al Noor Trading')}</p>
      <p><bdi className="lz-num lz-ltr">+966 11 234 5678</bdi></p>
      <Button size="sm">{t('إرسال رسالة', 'Send a message')}</Button>
    </SidePanel>
  );
}

function Dialogs({ t }: { t: Words }) {
  const [open, setOpen] = useState<'edit' | 'delete' | 'failing' | 'long' | 'customer' | null>(null);
  const [orders, setOrders] = useState(2);
  const [below, setBelow] = useState(0);
  const close = () => setOpen(null);
  return (
    <div className="lz-beside">
      <div>
        <h1>{t('النوافذ واللوحات', 'Dialogs and panels')}</h1>
        <Part title={t('النوافذ', 'Dialogs')}>
          <Button onClick={() => setOpen('edit')}>{t('تعديل', 'Edit')}</Button>
          <Button onClick={() => setOpen('delete')}>{t('حذف الطلب', 'Delete the order')}</Button>
          <Button onClick={() => setOpen('failing')}>{t('إغلاق السنة', 'Close the year')}</Button>
          <Button onClick={() => setOpen('long')}>{t('الشروط', 'Terms')}</Button>
          <Button onClick={() => setOpen('customer')}>{t('العميل', 'Customer')}</Button>
          <Button onClick={() => setBelow(below + 1)}>{t('زر في الصفحة', 'Button on the page')}</Button>
          <span className="lz-soft" data-test="numbers">{orders} {below}</span>
        </Part>
        {/* Longer than the screen, to see that the page behind a dialog stays where it is. */}
        <Part title={t('طلبات', 'Orders')} wide>
          <ul>{Array.from({ length: 60 }, (_, i) => <li key={i}>{t('طلب', 'Order')} <bdi className="lz-num">{11_000 + i}</bdi></li>)}</ul>
        </Part>
      </div>
      <Customer t={t} open={open === 'customer'} onClose={close} />
      <EditCategory t={t} open={open === 'edit'} onClose={close} />
      <ConfirmDialog
        open={open === 'delete'}
        title={t('حذف الطلب 11077؟', 'Delete order 11077?')}
        confirmText={t('حذف', 'Delete')}
        danger
        onCancel={close}
        onConfirm={async () => {
          await wait(150);
          setOrders(orders - 1);
          close();
          showToast(t('حُذف الطلب', 'The order was deleted'));
        }}
      >
        {t('لا يمكن التراجع عن الحذف.', 'This cannot be undone.')}
      </ConfirmDialog>
      <ConfirmDialog
        open={open === 'failing'}
        title={t('إغلاق سنة 2026؟', 'Close the year 2026?')}
        confirmText={t('إغلاق السنة', 'Close the year')}
        onCancel={close}
        onConfirm={async () => {
          await wait(150);
          throw new Error(t('بقيت 3 فواتير مفتوحة.', '3 invoices are still open.'));
        }}
      >
        {t('لن يمكن إضافة قيود بعدها.', 'No entries can be added after that.')}
      </ConfirmDialog>
      <Dialog open={open === 'long'} title={t('الشروط', 'Terms')} size="lg" closeOnEscape={false} onClose={close} footer={<Button variant="main" onClick={close}>{t('قرأتها', 'I have read them')}</Button>}>
        {Array.from({ length: 40 }, (_, i) => <p key={i}>{t('تُراجع الأسعار أول كل شهر، ويُبلغ العميل بالتغيير قبل أسبوع.', 'Prices are reviewed on the first of each month, and customers hear of a change a week before.')}</p>)}
      </Dialog>
      <Toasts />
    </div>
  );
}
export const dialogs: Example = t => <Dialogs t={t} />;

const nothing = () => {};
export const dialogOpen: Example = t => (
  <>
    <h1>{t('نافذة', 'A dialog')}</h1>
    <EditCategory t={t} open onClose={nothing} />
  </>
);
export const confirmOpen: Example = t => (
  <>
    <h1>{t('تأكيد', 'A question')}</h1>
    <ConfirmDialog open title={t('حذف الطلب 11077؟', 'Delete order 11077?')} confirmText={t('حذف', 'Delete')} danger onCancel={nothing} onConfirm={nothing}>
      {t('لا يمكن التراجع عن الحذف.', 'This cannot be undone.')}
    </ConfirmDialog>
  </>
);
export const panelOpen: Example = t => (
  <div className="lz-beside">
    <div>
      <h1>{t('لوحة مثبتة', 'A pinned panel')}</h1>
      <p>{t('تبقى الصفحة متاحة بجانب اللوحة.', 'The page can still be used beside the panel.')}</p>
    </div>
    <Customer t={t} open isPinned onClose={nothing} />
  </div>
);

/* The record is in the address: ?order=11077 opens the same one. */
const ORDERS = ['11076', '11077', '11078'];
function Order({ t, id, open }: { t: Words; id: string; open: (id: string | null) => void }) {
  const [note, setNote] = useState('');
  const [saves, setSaves] = useState(0);
  const at = ORDERS.indexOf(id);
  const [before, after] = [ORDERS[at - 1], ORDERS[at + 1]];
  return (
    <RecordPanel
      title={`${t('الطلب', 'Order')} ${id}`}
      status={<Badge tone="success">{t('مشحون', 'Shipped')}</Badge>}
      readOnly={id === '11078'}
      dirty={note !== ''}
      onSave={async () => {
        await wait(150);
        if (note === '!') throw new Error(t('سجل آخر يحمل الرقم نفسه.', 'Another record has the same number.'));
        setSaves(saves + 1);
        setNote('');
      }}
      onDelete={() => open(null)}
      onClose={() => open(null)}
      onPrevious={before ? () => open(before) : undefined}
      onNext={after ? () => open(after) : undefined}
      side={<p>{t('مرات الحفظ', 'Times saved')}: <bdi className="lz-num" data-test="saves">{saves}</bdi></p>}
    >
      <Field label={t('ملاحظة', 'Note')}>
        <TextInput value={note} onChange={setNote} readOnly={id === '11078'} />
      </Field>
    </RecordPanel>
  );
}
function Records({ t }: { t: Words }) {
  const [id, open] = useAddress('order');
  if (id) return <Order key={id} t={t} id={id} open={open} />;
  return (
    <>
      <h1>{t('الطلبات', 'Orders')}</h1>
      <div className="lib-row">{ORDERS.map(order => <Button key={order} onClick={() => open(order)}>{order}</Button>)}</div>
    </>
  );
}
export const records: Example = t => <Records t={t} />;
export const record: Example = t => <Order t={t} id="11077" open={nothing} />;
