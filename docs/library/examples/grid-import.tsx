/** @jsxImportSource react */
import { Button } from '@lozema/react';
import { ImportDialog } from '@lozema/react/grid-import';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

/* Stands for the server, which reads the file and checks every row. */
function Import({ t, isOpenFirst }: { t: Words; isOpenFirst: boolean }) {
  const [isOpen, setOpen] = useState(isOpenFirst);
  const [log, setLog] = useState<string[]>([]);
  const title = t('استيراد منتجات', 'Import products');
  return (
    <>
      <h1>{t('المنتجات', 'Products')}</h1>
      <Button icon="upload" onClick={() => setOpen(true)}>{title}</Button>
      <ImportDialog
        open={isOpen}
        title={title}
        template="data:text/csv,name"
        maxSize={5_242_880}
        fields={[
          { id: 'name', title: t('اسم المنتج', 'Product name'), also: ['Product name', 'اسم المنتج'], required: true },
          { id: 'sku', title: t('رمز المنتج', 'Product code'), required: true },
          { id: 'price', title: t('السعر', 'Price'), also: ['Price', 'السعر'] },
        ]}
        onRead={async file => {
          await wait(40);
          if (file.name.includes('bad')) throw new Error(t('الملف ليس ملف Excel سليمًا.', 'The file is not a good Excel file.'));
          return { token: file.name, columns: ['Product name', 'السعر', 'Barcode'], sample: [['كرسي مكتب', '1250', '622100'], ['Desk', '2300', '622101']], rows: file.name.includes('empty') ? 0 : 12 };
        }}
        onRun={async ({ token, mapping, isTest }) => {
          await wait(40);
          setLog(now => [...now, `${isTest ? 'test' : 'save'} ${JSON.stringify(mapping)}`]);
          if (token.includes('offline') && !log.length) throw new Error(t('تعذّر الاتصال.', 'No connection.'));
          if (token.includes('wrong')) return { added: 0, updated: 0, failed: 12, problems: [{ row: 2, message: t('الصف مكرر', 'The row is there twice') }] };
          if (token.includes('known')) return { added: 0, updated: 0, same: 12, failed: 0, problems: [] };
          if (token.includes('mixed')) return { added: 0, updated: 3, same: 9, failed: 0, problems: [] };
          return { added: 7, updated: 3, failed: 2, problems: [{ row: 5, field: 'price', message: t('السعر ليس رقمًا', 'The price is not a number') }, { row: 9, field: 'sku', message: t('الرمز مكرر في الملف', 'The code is there twice in the file') }] };
        }}
        onClose={() => setOpen(false)}
      />
      <output data-log={log.join('; ')} />
    </>
  );
}
export const gridImport: Example = t => <Import t={t} isOpenFirst={false} />;
export const gridImportOpen: Example = t => <Import t={t} isOpenFirst />;
