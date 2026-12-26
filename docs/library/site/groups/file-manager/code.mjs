const example = (label, lang) => `import { FileManager, serverFiles } from '@lozema/react/file-manager';
import { useState } from 'react';

/** The token comes from the page, as with every request that changes something. */
export function ProjectFiles({ token }: { token: string }) {
  const [storage] = useState(() => serverFiles({ url: '/files', language: '${lang}', headers: () => ({ RequestVerificationToken: token }) }));
  return <FileManager label="${label}" storage={storage} accept=".pdf,.docx,.xlsx,.txt,image/*" maxSize={25 * 1024 * 1024} />;
}
`;
export const code = { FileManager: { react: lang => (lang === 'ar' ? example('ملفات المشروع', 'ar') : example('Files of the project', 'en')) } };
