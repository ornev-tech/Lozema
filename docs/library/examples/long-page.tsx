/** @jsxImportSource react */
import { PageHeader } from '@lozema/react';
import { InPageNav } from '@lozema/react/content';
import type { Example } from './main';

export const longPage: Example = t => {
  const parts = [['store', t('المتجر', 'Store')], ['hours', t('مواعيد العمل', 'Opening hours')], ['tax', t('الضريبة', 'Tax')], ['mail', t('الرسائل', 'Messages')], ['safety', t('الأمان', 'Security')]] as const;
  return (
    <>
      <PageHeader title={t('إعدادات المتجر', 'Settings of the store')} />
      <div className="lz-tabs-beside">
        <InPageNav label={t('أقسام الصفحة', 'Sections of the page')} items={parts.filter(([id]) => id !== 'hours').map(([id, title]) => (id === 'store' ? { id, title, items: [{ id: 'hours', title: parts[1][1] }] } : { id, title }))} />
        <div>
          {parts.map(([id, title]) => (
            <section key={id} className="lib-long">
              {id === 'hours' ? <h3 id={id}>{title}</h3> : <h2 id={id}>{title}</h2>}
              <p>{t('ما يخص هذا القسم من الإعدادات.', 'The settings of this section.')}</p>
            </section>
          ))}
        </div>
      </div>
    </>
  );
};
