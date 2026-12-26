/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Guided from '@lozema/react/tour';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/tour/tour.css';

export const ProductTour: Sample = ({ t }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="lib-row">
        <div id="tour-search"><L.TextInput type="search" aria-label={t('بحث في الطلبات', 'Search in the orders')} placeholder={t('بحث', 'Search')} /></div>
        <div id="tour-new"><L.Button variant="main" icon="plus">{t('طلب جديد', 'New order')}</L.Button></div>
        <L.Button icon="star" onClick={() => setOpen(true)}>{t('ابدأ الجولة', 'Start the tour')}</L.Button>
      </div>
      <Guided.ProductTour
        open={open}
        onClose={() => setOpen(false)}
        steps={[
          { id: 'hello', title: t('أهلًا بك في الطلبات', 'Welcome to the orders'), text: t('ثلاث خطوات قصيرة، ويمكنك الخروج منها في أي وقت.', 'Three short steps. You can leave them at any time.') },
          { id: 'search', target: '#tour-search', title: t('ابحث عن أي طلب', 'Find any order'), text: t('برقمه أو باسم العميل أو برقم هاتفه.', 'By its number, the name of the customer or their phone.') },
          { id: 'new', target: '#tour-new', title: t('أضف طلبًا', 'Add an order'), text: t('للطلبات التي تصلك بالهاتف. يمكنك حفظها كمسودة.', 'For orders that come by phone. You can keep them as a draft.') },
        ]}
      />
    </>
  );
};
