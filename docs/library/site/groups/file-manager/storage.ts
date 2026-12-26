import type { FileEntry, FileStorage } from '@lozema/react/file-manager';
import { pictures } from '../../data/pictures';

type Words = (ar: string, en: string) => string;
type Kept = FileEntry & { folder: string | null };

export const projectFiles = (t: Words): Kept[] => {
  const [sara, fahad] = [t('سارة العتيبي', 'Sara Al-Otaibi'), t('فهد المطيري', 'Fahad Al-Mutairi')];
  return [
    { id: 'contracts', folder: null, name: t('العقود', 'Contracts'), isFolder: true, changedAt: '2026-12-18', changedBy: sara },
    { id: 'photos', folder: null, name: t('صور المنتجات', 'Product photos'), isFolder: true, changedAt: '2026-12-21', changedBy: fahad },
    { id: 'archive', folder: 'contracts', name: t('أرشيف 2025', 'Archive 2025'), isFolder: true, changedAt: '2026-01-04', changedBy: sara },
    { id: 'supply', folder: 'contracts', name: t('عقد التوريد.pdf', 'Supply contract.pdf'), isFolder: false, size: 842_000, type: 'application/pdf', changedAt: '2026-12-18', changedBy: sara },
    { id: 'chair-front', folder: 'photos', name: 'chair-front.png', isFolder: false, size: 1_363_149, type: 'image/png', thumbnail: pictures.chairFront, changedAt: '2026-12-21', changedBy: fahad },
    { id: 'prices', folder: null, name: t('قائمة الأسعار.xlsx', 'Price list.xlsx'), isFolder: false, size: 48_128, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', changedAt: '2026-12-20', changedBy: sara },
    { id: 'terms', folder: null, name: t('شروط التوريد.pdf', 'Terms of supply.pdf'), isFolder: false, size: 184_320, type: 'application/pdf', changedAt: '2026-12-12', changedBy: fahad, can: { rename: false, move: false, remove: false } },
    { id: 'office', folder: null, name: 'office.png', isFolder: false, size: 2_202_010, type: 'image/png', thumbnail: pictures.chairFront, changedAt: '2026-12-23', changedBy: fahad },
    { id: 'notes', folder: null, name: t('ملاحظات الاجتماع.txt', 'Meeting notes.txt'), isFolder: false, size: 640, type: 'text/plain', changedAt: '2026-12-24', changedBy: sara },
  ];
};

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((done, fail) => {
  const timer = setTimeout(done, ms);
  signal?.addEventListener('abort', () => {
    clearTimeout(timer);
    fail(new Error('stopped'));
  });
});

/** Keeps folders and files in the memory of the page. It stands for a server, with the refusals that a server gives. */
export const treeStorage = (t: Words, first = projectFiles(t), step = 100): FileStorage => {
  let all = first;
  let last = 0;
  const own = new Map<string, Blob>();
  const free = (name: string, folder: string | null, except = '') => {
    if (all.some(one => one.folder === folder && one.id !== except && one.name.toLowerCase() === name.toLowerCase())) throw new Error(t('يوجد هنا عنصر بهذا الاسم', 'There is something with this name here already'));
  };
  const above = (id: string | null): Kept[] => {
    const one = all.find(entry => entry.id === id);
    return one ? [...above(one.folder), one] : [];
  };
  return {
    open: async (folder, { signal }) => {
      await wait(step, signal);
      return { path: above(folder).map(({ id, name }) => ({ id, name })), entries: all.filter(one => one.folder === folder), can: { addFiles: true, addFolders: true } };
    },
    upload: async (file, folder, { signal, onProgress }) => {
      for (const part of [0.3, 0.7, 1]) {
        await wait(step, signal);
        onProgress(part);
      }
      const id = `new-${++last}`;
      own.set(id, file);
      all = [...all, { id, folder, name: file.name, isFolder: false, size: file.size, type: file.type, changedAt: '2026-12-26' }];
      return { id };
    },
    addFolder: async (name, folder) => {
      await wait(step);
      free(name, folder);
      all = [...all, { id: `new-${++last}`, folder, name, isFolder: true, changedAt: '2026-12-26' }];
    },
    rename: async ({ id }, name) => {
      await wait(step);
      free(name, all.find(one => one.id === id)?.folder ?? null, id);
      all = all.map(one => (one.id === id ? { ...one, name } : one));
    },
    move: async ({ id, name }, folder) => {
      await wait(step);
      if (above(folder).some(one => one.id === id)) throw new Error(t('لا يمكن نقل مجلد إلى داخله', 'A folder cannot move into itself'));
      free(name, folder, id);
      all = all.map(one => (one.id === id ? { ...one, folder } : one));
    },
    remove: async ({ id }) => {
      await wait(step);
      all = all.filter(one => !above(one.id).some(two => two.id === id));
    },
    address: ({ id, name }) => URL.createObjectURL(own.get(id) ?? new Blob([name], { type: 'text/plain' })),
  };
};
