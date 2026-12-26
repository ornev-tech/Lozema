/** @jsxImportSource react */
/* The first of the recommended parts of the second inventory, all on one page, for the pictures. */
import { AddressEditor, BarcodeInput, QuantityInput, TimeRangePicker } from '../site/groups/combined-fields/samples';
import { AvatarGroup, CodeBlock, ShortText } from '../site/groups/reading/samples';
import { AddressRead, AddressWrong, AvatarGroupEmpty, BarcodeOff, QuantityOff, QuantityRead, ShortTextOpen, TimeRangeOff, TimeRangeRead, TimeRangeWrong } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const combined: Example = t => (
  <>
    <h1>{t('مكونات موصى بها', 'Recommended components')}</h1>
    <Part title={t('نص يُختصر ويُفتح', 'Shortened text')} wide><ShortText t={t} /><ShortTextOpen t={t} /></Part>
    <Part title={t('مقطع شيفرة', 'Code block')} wide><CodeBlock t={t} /></Part>
    <Part title={t('مجموعة أشخاص', 'Avatar group')}><AvatarGroup t={t} /><AvatarGroupEmpty t={t} /></Part>
    <Part title={t('مدى زمني', 'Time range')} wide><TimeRangePicker t={t} /><TimeRangeWrong t={t} /><TimeRangeOff t={t} /><TimeRangeRead t={t} /></Part>
    <Part title={t('رقم بوحدة تتغير', 'Unit selector')}><QuantityInput t={t} /><QuantityOff t={t} /><QuantityRead t={t} /></Part>
    <Part title={t('باركود', 'Barcode')}><BarcodeInput t={t} /><BarcodeOff t={t} /></Part>
    <Part title={t('محرر العنوان', 'Address editor')} wide><AddressEditor t={t} /><AddressWrong t={t} /><AddressRead t={t} /></Part>
  </>
);
