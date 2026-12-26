/** @jsxImportSource react */
import { formatMoney } from '@lozema/core';
import * as L from '@lozema/react';
import * as Records from '@lozema/react/advanced-records';
import * as Extras from '@lozema/react/extras';
import { useState } from 'react';
import { gulf } from '../../data/gulf';
import { pictures } from '../../data/pictures';
import type { Sample } from '../../samples';

export const Rating: Sample = ({ t }) => {
  const [score, setScore] = useState<number | null>(4);
  return (
    <>
      <L.Field group label={t('تقييمك للمنتج', 'Your rating of the product')}><Extras.Rating clearable value={score} onChange={setScore} /></L.Field>
      <p>{t('متوسط العملاء', 'Average of customers')}: <Extras.Rating value={4.3} count={128} /></p>
    </>
  );
};

export const SignaturePad: Sample = ({ t }) => {
  const [signature, setSignature] = useState<Extras.Signature | null>(null);
  return (
    <>
      <L.Field group required label={t('توقيع المستلم', 'Signature of the receiver')} hint={t('يؤكد استلام الطلب 11077.', 'Confirms that order 11077 was received.')}><Extras.SignaturePad value={signature} onChange={setSignature} /></L.Field>
      <L.Button variant="main" disabled={!signature} onClick={() => L.showToast(t('حُفظ التوقيع', 'Signature saved'))}>{t('تأكيد الاستلام', 'Confirm')}</L.Button>
    </>
  );
};

export const ImageCarousel: Sample = ({ t }) => {
  const [open, setOpen] = useState<string | null>(null);
  const images = [
    { id: 'front', src: pictures.chairFront, text: t('الكرسي من الأمام', 'The chair from the front'), caption: t('قماش مقاوم للبقع', 'Stain-resistant fabric') },
    { id: 'side', src: pictures.chairSide, text: t('الكرسي من الجانب', 'The chair from the side'), caption: t('ظهر مائل قابل للضبط', 'The back can be adjusted') },
    { id: 'back', src: pictures.chairBack, text: t('الكرسي من الخلف', 'The chair from the back'), caption: t('دعامة لأسفل الظهر', 'A support for the lower back') },
  ];
  return (
    <>
      <Extras.ImageCarousel thumbnails label={t('كرسي مكتب', 'Office chair')} images={images} onOpen={setOpen} />
      <Records.ImageViewer title={t('كرسي مكتب', 'Office chair')} images={images} open={open} onOpen={setOpen} />
    </>
  );
};

export const MapView: Sample = ({ t }) => {
  const reader = L.useReader();
  const [selected, setSelected] = useState<string | null>('sa');
  return (
    <Extras.MapView
      title={t('المبيعات حسب الدولة', 'Sales by country')}
      summary={t('السعودية هي الأعلى.', 'Saudi Arabia is the highest.')}
      selected={selected}
      onSelect={setSelected}
      format={value => formatMoney(value, 'SAR', reader)}
      regions={[
        { id: 'sa', name: t('السعودية', 'Saudi Arabia'), value: 480_000, outline: gulf.sa },
        { id: 'ae', name: t('الإمارات', 'United Arab Emirates'), value: 310_000, outline: gulf.ae },
        { id: 'om', name: t('عُمان', 'Oman'), value: 95_000, outline: gulf.om },
        { id: 'kw', name: t('الكويت', 'Kuwait'), value: 170_000, outline: gulf.kw },
        { id: 'qa', name: t('قطر', 'Qatar'), value: 140_000, outline: gulf.qa },
        { id: 'bh', name: t('البحرين', 'Bahrain'), value: null, outline: gulf.bh },
      ]}
      places={[{ id: 'store', name: t('المستودع الرئيسي، الرياض', 'Main warehouse, Riyadh'), at: [46.7, 24.7] }]}
    />
  );
};

export const Footer: Sample = ({ t }) => <Extras.Footer version="2.4.0" links={[{ text: t('الشروط', 'Terms'), href: '#terms' }, { text: t('الخصوصية', 'Privacy'), href: '#privacy' }]}>{t('© 2026 شركة النور', '© 2026 Al Noor Company')}</Extras.Footer>;
