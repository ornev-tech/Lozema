import { Field, TextArea, useReader } from '@lozema/react';
import { AttachmentManager, type Attachment, type AttachmentStorage } from '@lozema/react/attachments';
import { Divider, Splitter } from '@lozema/react/layout';
import { QrCode } from '@lozema/react/qr-code';
import { useState } from 'react';

/** Keeps the files in the memory of the page. With a server of your own, `serverStorage({ url, language })` stands here. */
function memoryStorage(): AttachmentStorage {
  const kept = new Map<string, { attachment: Attachment; file: File }>();
  let last = 0;
  return {
    list: async () => [...kept.values()].map(({ attachment }) => attachment),
    upload: async (file, { onProgress }) => {
      const attachment = { id: String(++last), name: file.name, size: file.size, type: file.type };
      kept.set(attachment.id, { attachment, file });
      onProgress(1);
      return attachment;
    },
    remove: async ({ id }) => kept.delete(id),
    address: ({ id }) => URL.createObjectURL(kept.get(id)!.file),
  };
}

/** Two panels whose sizes this browser keeps, with the files of a product, its code and a note. */
export function ProductDetails() {
  const { language } = useReader();
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [storage] = useState(memoryStorage);
  const [note, setNote] = useState('');
  return (
    <Splitter
      height={340}
      saveAs="product-details"
      panels={[
        { id: 'files', label: t('الملفات', 'Files'), size: 60, min: 240, content: <AttachmentManager label={t('ملفات المنتج', 'Files of the product')} storage={storage} accept=".pdf,image/*" maxFiles={5} /> },
        { id: 'code', label: t('الرمز', 'Code'), min: 200, collapsible: true, content: (
          <>
            <QrCode value="https://example.com/products/1" label={t('يفتح صفحة المنتج', 'Opens the page of the product')} size={140} />
            <Divider label={t('ملاحظة', 'Note')} />
            <Field label={t('ملاحظة للمستودع', 'Note for the warehouse')}><TextArea rows={2} value={note} onChange={setNote} /></Field>
          </>
        ) },
      ]}
    />
  );
}
