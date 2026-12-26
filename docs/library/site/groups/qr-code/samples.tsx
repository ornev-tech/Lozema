/** @jsxImportSource react */
import * as Codes from '@lozema/react/qr-code';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/qr-code/qr-code.css';

export const QrCode: Sample = ({ t }) => <Codes.QrCode tools value="https://example.com/orders/10760" label={t('يفتح الطلب 10760', 'Opens order 10760')} fileName="order-10760" />;
