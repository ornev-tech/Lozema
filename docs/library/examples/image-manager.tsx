/** @jsxImportSource react */
import { ImageManager, type ManagedImage } from '@lozema/react/image-manager';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const picture = (color: string, width = 800, height = 600) => `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"%3E%3Crect width="100%25" height="100%25" fill="%23${color}"/%3E%3Ccircle cx="50%25" cy="50%25" r="25%25" fill="white"/%3E%3C/svg%3E`;
const start = (t: Words): ManagedImage[] => [
  { id: 'front', url: picture('2f7d8c'), name: 'front.png', size: 245_760, width: 800, height: 600, text: t('الكرسي من الأمام', 'The chair from the front') },
  { id: 'side', url: picture('8c5a2f', 600, 900), name: t('صورة جانبية للكرسي مع اسم طويل.jpg', 'a view from the side with a long name.jpg'), size: 1_887_437, width: 600, height: 900 },
  { id: 'red', url: picture('b3311f'), name: 'haly-red.webp', size: 98_304, width: 800, height: 600 },
  { id: 'lost', url: 'data:image/png;base64,AAAA', name: 'lost.png', size: 51_200 },
];

/* Stands for the server. Files with these words in their name and the third change of the order fail. */
function Images({ t, first, readOnly = false }: { t: Words; first: ManagedImage[]; readOnly?: boolean }) {
  const [images, setImages] = useState(first);
  const [log, setLog] = useState<string[]>([]);
  const note = (text: string) => setLog(now => [...now, text]);
  const moves = log.filter(one => one.startsWith('move')).length;
  return (
    <>
      <h1>{t('صور المنتج', 'Images of the product')}</h1>
      <ImageManager
        label={t('صور المنتج', 'Images of the product')}
        images={images}
        readOnly={readOnly}
        maxSize={1_048_576}
        maxImages={6}
        onAdd={async (file, { signal, onProgress }) => {
          onProgress(0.4);
          /* As `fetch` with the signal does: it ends as soon as somebody stops it. */
          await Promise.race([wait(file.name.includes('slow') ? 30_000 : 60), new Promise(resolve => { signal.addEventListener('abort', resolve); })]);
          if (signal.aborted) return;
          note(`add ${file.name}`);
          if (file.name.includes('fail') && !log.includes(`add ${file.name}`)) throw new Error(t('الملف ليس صورة سليمة.', 'The file is not a good image.'));
          setImages(now => [...now, { id: file.name, url: picture('5b4a8c'), name: file.name, size: file.size, width: 800, height: 600 }]);
        }}
        onMove={async ids => {
          note(`move ${ids.join(' ')}`);
          await wait(40);
          if (moves === 2) throw new Error('offline');
          setImages(now => now.toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)));
        }}
        onRemove={async ids => {
          await wait(40);
          if (ids.includes('lost')) throw new Error(t('لا تملك صلاحية الحذف.', 'You may not delete it.'));
          note(`remove ${ids.join(' ')}`);
          setImages(now => now.filter(image => !ids.includes(image.id)));
        }}
      />
      <output data-log={log.join('; ')} />
    </>
  );
}
export const imageManager: Example = t => <Images t={t} first={start(t)} />;
export const imageManagerEmpty: Example = t => <Images t={t} first={[]} />;
export const imageManagerRead: Example = t => <Images t={t} first={start(t).slice(0, 2)} readOnly />;
