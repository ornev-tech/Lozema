/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Fields from '@lozema/react/combined-fields';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/combined-fields/combined-fields.css';

export const TimeRangePicker: Sample = ({ t }) => {
  const [hours, setHours] = useState<Fields.TimeRange>({ from: '22:00', to: '07:00' });
  return (
    <L.Field group label={t('ساعات الهدوء', 'Quiet hours')} hint={t('لا تصل إشعارات خلالها.', 'No notifications arrive during them.')}>
      <Fields.TimeRangePicker overnight value={hours} onChange={setHours} />
    </L.Field>
  );
};

export const QuantityInput: Sample = ({ t }) => {
  const [weight, setWeight] = useState<{ value: number | null; unit: string }>({ value: 1.5, unit: 'kg' });
  return (
    <L.Field label={t('وزن الطرد', 'Weight of the parcel')}>
      <Fields.QuantityInput
        value={weight.value}
        unit={weight.unit}
        units={[
          { id: 'g', text: t('جم', 'g'), factor: 1 },
          { id: 'kg', text: t('كجم', 'kg'), factor: 1000 },
          { id: 't', text: t('طن', 't'), factor: 1_000_000 },
        ]}
        min={1}
        onChange={(value, unit) => setWeight({ value, unit })}
      />
    </L.Field>
  );
};

export const BarcodeInput: Sample = ({ t }) => {
  const [code, setCode] = useState<string | null>('2001234567893');
  return (
    <L.Field label={t('باركود المنتج', 'Barcode of the product')} hint={t('اكتبه أو امسحه.', 'Type it or scan it.')}>
      <Fields.BarcodeInput value={code} onChange={setCode} />
    </L.Field>
  );
};

export const AddressEditor: Sample = ({ t }) => {
  const [address, setAddress] = useState<Fields.Address>({ country: 'SA', building: '2929', street: t('شارع العليا', 'Olaya Street'), district: t('العليا', 'Al Olaya'), city: t('الرياض', 'Riyadh'), region: 'SA-01', postalCode: '12211' });
  return (
    <L.FormSection title={t('عنوان الشحن', 'Shipping address')}>
      <Fields.AddressEditor value={address} onChange={setAddress} />
    </L.FormSection>
  );
};
