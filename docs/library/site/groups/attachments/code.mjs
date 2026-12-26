const example = (label, lang) => `import { AttachmentManager, serverStorage } from '@lozema/react/attachments';
import { useState } from 'react';

export function OrderFiles({ order, mayChange }: { order: number; mayChange: boolean }) {
  const [storage] = useState(() => serverStorage({ url: \`/api/orders/\${order}/files\`, language: '${lang}' }));
  return (
    <AttachmentManager
      label="${label}"
      storage={storage}
      rights={{ add: mayChange, remove: mayChange }}
      accept=".pdf,.docx,image/*"
      maxSize={5 * 1024 * 1024}
      maxFiles={8}
    />
  );
}
`;
export const code = { AttachmentManager: { react: lang => (lang === 'ar' ? example('ملفات الطلب', 'ar') : example('Files of the order', 'en')) } };
