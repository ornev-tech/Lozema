/** @jsxImportSource react */
import { announce, Badge, Button, Callout, EmptyState, ErrorPage, IconButton, PopoverButton, ProgressBar, showToast, Skeleton, Spinner, StatusDot, Switch, Tags, Toasts } from '@lozema/react';
import { useEffect, useState } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];

function Feedback({ t }: { t: Words }) {
  const [tags, setTags] = useState([
    { value: 'whole', text: t('جملة', 'Wholesale') },
    { value: 'retail', text: t('تجزئة', 'Retail') },
    { value: 'export', text: t('تصدير', 'Export') },
  ]);
  const [filters, setFilters] = useState(['late']);
  const [part, setPart] = useState(0.45);
  const [isOpen, setOpen] = useState(true);
  const [failure, setFailure] = useState(false);
  const [below, setBelow] = useState(0);
  const [compact, setCompact] = useState(false);
  const [undone, setUndone] = useState(0);
  return (
    <>
      <h1>{t('الحالة والرسائل', 'Status and messages')}</h1>
      <Part title={t('العلامات', 'Marks')}>
        <Badge>{t('مسودة', 'Draft')}</Badge>
        <Badge tone="info">{t('جديد', 'New')}</Badge>
        <Badge tone="success" icon="check">{t('مشحون', 'Shipped')}</Badge>
        <Badge tone="warning">{t('متأخر', 'Late')}</Badge>
        <Badge tone="danger">{t('ملغى', 'Canceled')}</Badge>
        <StatusDot tone="success" live>{t('متصل', 'Online')}</StatusDot>
        <StatusDot tone="warning">{t('بعيد', 'Away')}</StatusDot>
        <StatusDot>{t('غير متصل', 'Offline')}</StatusDot>
        <IconButton icon="bell" label={t('الإشعارات', 'Notices')} count={3} />
        <IconButton icon="mail" label={t('الرسائل', 'Mail')} count={128} />
      </Part>
      <Part title={t('الوسوم', 'Tags')}>
        <Tags label={t('التصنيفات', 'Categories')} items={tags} onRemove={value => setTags(tags.filter(tag => tag.value !== value))} />
        <Tags
          label={t('تصفية سريعة', 'Quick filters')}
          items={[{ value: 'late', text: t('متأخر', 'Late') }, { value: 'mine', text: t('طلباتي', 'My orders') }]}
          selected={filters}
          onSelect={(value, selected) => setFilters(selected ? [...filters, value] : filters.filter(other => other !== value))}
        />
      </Part>
      <Part title={t('رسائل الصفحة', 'Messages on the page')} wide>
        <div className="lib-form">
          <Callout title={t('الجرد يبدأ غدًا', 'Stocktaking starts tomorrow')}>{t('أكمل طلبات اليوم قبل السادسة.', "Finish today's orders before six.")}</Callout>
          <Callout tone="success" title={t('اكتمل الاستيراد', 'The import is complete')} />
          <Callout tone="warning" title={t('المخزون منخفض', 'Stock is low')} actions={<Button size="sm">{t('طلب كمية', 'Order more')}</Button>}>
            {t('بقي 4 قطع من GWC-18.', '4 pieces of GWC-18 are left.')}
          </Callout>
          {isOpen ? (
            <Callout tone="danger" title={t('تعذر الحفظ', 'Could not save')} onClose={() => setOpen(false)}>
              {t('سجل آخر يحمل الرقم نفسه.', 'Another record has the same number.')}
            </Callout>
          ) : null}
        </div>
        <Button onClick={() => setFailure(true)}>{t('إظهار خطأ', 'Show an error')}</Button>
        {failure ? <Callout announce tone="danger" title={t('انقطع الاتصال', 'The connection was lost')} /> : null}
      </Part>
      <Part title={t('الرسائل القصيرة', 'Short messages')}>
        <Button onClick={() => void showToast(t('تم الحفظ', 'Saved'))}>{t('حفظ', 'Save')}</Button>
        <Button onClick={() => void showToast(t('حُذف الطلب', 'The order was deleted'), { tone: 'info', duration: 1500, action: { text: t('تراجع', 'Undo'), run: () => setUndone(n => n + 1) } })}>{t('حذف', 'Delete')}</Button>
        <Button onClick={() => void showToast(t('تعذر الإرسال', 'Could not send'), { tone: 'danger' })}>{t('إرسال', 'Send')}</Button>
        <Button onClick={() => announce(t('عدد السجلات: 12', 'Records: 12'))}>{t('تصفية', 'Filter')}</Button>
        <PopoverButton icon="gear" label={t('خيارات العرض', 'View options')}>
          <Switch label={t('عرض مضغوط', 'Compact view')} checked={compact} onChange={setCompact} />
        </PopoverButton>
        <Button onClick={() => setBelow(below + 1)}>{t('زر آخر', 'Another button')}</Button>
        <bdi className="lz-num lz-muted" data-test="numbers">
          {undone} {below}
        </bdi>
      </Part>
      <Part title={t('الانتظار', 'Waiting')} wide>
        <div className="lib-form">
          <ProgressBar label={t('رفع الملفات', 'Uploading files')} value={part} />
          <ProgressBar label={t('التصدير', 'Export')} value={30} max={100} state="paused" />
          <ProgressBar label={t('الاستيراد', 'Import')} value={70} max={100} state="failed" />
          <Spinner />
          <Skeleton count={3} />
          <Skeleton shape="record" count={2} />
        </div>
        <Button onClick={() => setPart(Math.min(1, part + 0.1))}>{t('التالي', 'Next')}</Button>
      </Part>
      <Toasts />
    </>
  );
}

function Missing({ t }: { t: Words }) {
  useEffect(() => {
    showToast(t('تم الحفظ', 'Saved'), { duration: Infinity });
    showToast(t('نُقل الطلب إلى الأرشيف', 'The order was archived'), { tone: 'info', duration: Infinity, action: { text: t('تراجع', 'Undo'), run: () => {} } });
    showToast(t('تعذر إرسال البريد إلى العميل', 'The mail to the customer could not be sent'), { tone: 'danger' });
  }, [t]);
  return (
    <>
      <h1>{t('صفحات بلا محتوى', 'Pages without content')}</h1>
      <ErrorPage code={500} reference="7F3A-91C2" onRetry={() => {}} />
      <div className="lib-form">
        <EmptyState kind="noData" action={<Button icon="plus">{t('إضافة عميل', 'Add customer')}</Button>} />
        <EmptyState kind="noResults" action={<Button>{t('مسح البحث', 'Clear search')}</Button>} />
        <EmptyState kind="noAccess" />
      </div>
      <Toasts />
    </>
  );
}

export const feedback: Example = t => <Feedback t={t} />;
export const missing: Example = t => <Missing t={t} />;
