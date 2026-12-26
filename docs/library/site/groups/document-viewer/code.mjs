const example = (name, note) => `import { DocumentViewer } from '@lozema/react/document-viewer';

/** ${note} */
export function Contract({ id }: { id: string }) {
  return <DocumentViewer name="${name}" src={\`/files/\${id}/content\`} download={\`/files/\${id}/content?download=true\`} />;
}
`;
export const code = { DocumentViewer: { react: lang => (lang === 'ar' ? example('العقد.docx', 'العنوان من مدير الملفات، ويسأل الخادم عن الصلاحية في كل مرة.') : example('Contract.docx', 'The address is that of the file manager, and the server asks for the right each time.')) } };
