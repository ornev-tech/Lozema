/** @jsxImportSource react */
import * as Reading from '@lozema/react/reading';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/reading/reading.css';

export const ShortText: Sample = ({ t }) => (
  <Reading.ShortText lines={2} text={t('اتصل العميل يوم الأحد وطلب تأجيل التسليم أسبوعًا لأن المكتب الجديد لم يجهز بعد. اتفقنا على أن يبقى الطلب في المستودع حتى نهاية الشهر دون رسوم تخزين.\nطلب أيضًا أن يصل المكتب مفككًا لأن المصعد ضيق، وأن يتصل السائق قبل الوصول بساعة. رقم المشرف في الموقع مكتوب على الفاتورة، ومدخل الشحن من الشارع الخلفي بجوار المسجد. لا يُسمح بالتفريغ بعد الرابعة عصرًا. الدفع عند الاستلام بالبطاقة.', 'The customer called on Sunday and asked to move the delivery by a week, because the new office is not ready. We agreed to keep the order in the warehouse until the end of the month without a storage fee.\nThe desk should arrive in parts, because the lift is narrow, and the driver should call an hour before. The number of the supervisor on site stands on the invoice, and the entrance for goods is in the street behind, beside the mosque. Nothing may be unloaded after four. Payment is by card on delivery.')} />
);

export const CodeBlock: Sample = ({ t }) => (
  <Reading.CodeBlock
    title="order.json"
    label={t('رد الخادم على الطلب', 'Answer of the server to the order')}
    numbers
    marked={[3]}
    code={'{\n  "number": 10760,\n  "status": "paid",\n  "total": { "amount": 1250, "currency": "SAR" }\n}'}
  />
);

export const AvatarGroup: Sample = ({ t }) => (
  <Reading.AvatarGroup
    label={t('المسؤولون عن الطلب', 'Responsible for the order')}
    people={[
      { id: '1', name: t('سارة الحربي', 'Sara Alharbi'), detail: t('المبيعات', 'Sales') },
      { id: '2', name: t('خالد منصور', 'Khaled Mansour'), detail: t('المستودع', 'Warehouse') },
      { id: '3', name: t('منى عادل', 'Mona Adel'), detail: t('الحسابات', 'Accounts') },
      { id: '4', name: t('يوسف سالم', 'Yousef Salem'), detail: t('التوصيل', 'Delivery') },
      { id: '5', name: t('هند ناصر', 'Hind Nasser'), detail: t('خدمة العملاء', 'Customer service') },
    ]}
  />
);
