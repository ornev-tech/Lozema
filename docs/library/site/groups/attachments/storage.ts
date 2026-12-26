import type { Attachment, AttachmentStorage } from '@lozema/react/attachments';
import { pictures } from '../../data/pictures';

type Words = (ar: string, en: string) => string;

/** A small PDF file with one line on it, so that the example needs no server. */
const pdf = (line: string) => {
  const text = `BT /F1 24 Tf 60 760 Td (${line}) Tj ET`;
  const parts = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${text.length}>>stream\n${text}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let file = '%PDF-1.4\n';
  const places = parts.map((part, at) => {
    const place = file.length;
    file += `${at + 1} 0 obj${part}endobj\n`;
    return place;
  });
  const start = file.length;
  file += `xref\n0 6\n0000000000 65535 f \n${places.map(place => `${String(place).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;
  return new Blob([file], { type: 'application/pdf' });
};
const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((done, fail) => {
  const timer = setTimeout(done, ms);
  signal?.addEventListener('abort', () => {
    clearTimeout(timer);
    fail(new Error('stopped'));
  });
});

export const orderFiles = (t: Words): Attachment[] => [
  { id: 'invoice', name: t('فاتورة 10760.pdf', 'Invoice 10760.pdf'), size: 184_320, type: 'application/pdf', addedBy: t('سارة العتيبي', 'Sara Al-Otaibi'), addedAt: '2026-12-20' },
  { id: 'chair', name: t('الكرسي عند التسليم.svg', 'Chair on delivery.svg'), size: 1_363_149, type: 'image/svg+xml', thumbnail: pictures.chairFront, addedBy: t('فهد المطيري', 'Fahad Al-Mutairi'), addedAt: '2026-12-21' },
  { id: 'terms', name: t('شروط العقد.docx', 'Terms of the contract.docx'), size: 48_128, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', addedBy: t('سارة العتيبي', 'Sara Al-Otaibi'), addedAt: '2026-12-21', can: { remove: false } },
];

/** Keeps the files in the memory of the page. It stands for a server: a file with `fail` in its name is refused once. */
export const pageStorage = (t: Words, first = orderFiles(t), step = 120): AttachmentStorage => {
  let files = first;
  const own = new Map<string, Blob>([['invoice', pdf('Invoice 10760')]]);
  const refused = new Set<string>();
  let last = 0;
  return {
    list: async ({ signal }) => {
      await wait(step, signal);
      return files;
    },
    upload: async (file, { signal, onProgress }) => {
      for (const part of [0.2, 0.5, 0.8, 1]) {
        await wait(step, signal);
        onProgress(part);
      }
      if (file.name.includes('fail') && !refused.has(file.name)) {
        refused.add(file.name);
        throw new Error(t('انقطع الاتصال أثناء الرفع', 'The connection was lost during the upload'));
      }
      const id = `new-${++last}`;
      own.set(id, file);
      const saved: Attachment = { id, name: file.name, size: file.size, type: file.type, ...(file.type.startsWith('image/') ? { thumbnail: URL.createObjectURL(file) } : {}) };
      files = [...files, saved];
      return saved;
    },
    remove: async ({ id }) => {
      await wait(step);
      files = files.filter(one => one.id !== id);
    },
    address: ({ id }) => {
      const file = own.get(id);
      return file ? URL.createObjectURL(file) : pictures.chairFront;
    },
  };
};
