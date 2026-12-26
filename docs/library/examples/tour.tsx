/** @jsxImportSource react */
/* A step of the tour, open, for the pictures. */
import * as L from '@lozema/react';
import { ProductTour } from '@lozema/react/tour';
import type { Example } from './main';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../src/Lozema.Core/components/tour/tour.css';

export const tour: Example = t => (
  <>
    <h1>{t('الجولة التعريفية', 'Product tour')}</h1>
    <div id="tour-picture"><L.Button variant="main" icon="plus">{t('طلب جديد', 'New order')}</L.Button></div>
    <p>{t('الصفحة خلف الجولة معتمة ولا تعمل.', 'The page behind the tour is dark and does not react.')}</p>
    <ProductTour
      open
      onClose={() => {}}
      steps={[
        { id: 'new', target: '#tour-picture', title: t('أضف طلبًا', 'Add an order'), text: t('للطلبات التي تصلك بالهاتف. يمكنك حفظها كمسودة.', 'For orders that come by phone. You can keep them as a draft.') },
        { id: 'list', title: t('كل الطلبات هنا', 'All orders are here'), text: t('الأحدث أولًا.', 'The latest first.') },
      ]}
    />
  </>
);
