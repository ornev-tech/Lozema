/* What the search of the library finds: components, guides, properties and events, and the texts of the pages.
   The build writes the list, and it is loaded when somebody searches for the first time. */
import { normalize, search, type Findable } from '@lozema/core';

type Kept = [title: string, other: string, code: string, words: string, where: string, url: string];
export interface Found {
  pages: Kept[];
  guides: Kept[];
  properties: Kept[];
  texts: Kept[];
}
interface Line extends Findable {
  where: string;
  url: string;
}
const names = {
  ar: { pages: 'المكونات', guides: 'الأدلة', properties: 'الخصائص والأحداث', texts: 'في نصوص الصفحات' },
  en: { pages: 'Components', guides: 'Guides', properties: 'Properties and events', texts: 'In the texts of the pages' },
};
const kinds = ['pages', 'guides', 'properties', 'texts'] as const;

/** How many letters have to change to get from one word to the other. */
const distance = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
};

export const finder = (language: 'ar' | 'en', assets: string) => {
  let all: Record<(typeof kinds)[number], Line[]> | undefined;
  let words: string[] = [];
  const load = async () => {
    const answer = await fetch(`${assets}search-${language}.json`);
    if (!answer.ok) throw new Error('The list of the library is missing');
    const read = (await answer.json()) as Found;
    const lines = (kept: Kept[]) => kept.map(([title, other, detail, also, where, url]): Line => ({ title, other, detail, also, where, url: `${assets}../${language}/${url}` }));
    all = { pages: lines(read.pages), guides: lines(read.guides), properties: lines(read.properties), texts: lines(read.texts) };
    words = [...new Set(read.pages.flatMap(([title, other, code, also]) => [title, other, code, ...also.split(' ')]).filter(word => word.length > 2 && !word.startsWith('LZ-')))];
  };
  return {
    recent: 'lozema-library-searches',
    find: async (query: string) => {
      if (!all) await load();
      const seen = new Set<string>();
      const typed = normalize(query).split(' ');
      return kinds.map(kind => ({
        name: names[language][kind],
        items: search(all![kind], query).filter(one => {
          /* A page that was found by its name need not come again for its text. */
          if (seen.has(one.url)) return false;
          /* The name of a component finds the component, not each of its properties. */
          if (kind === 'properties' && !typed.some(word => normalize(one.title).includes(word))) return false;
          seen.add(one.url);
          return true;
        }).map(({ title, other, detail, where, url }) => ({ title, other, detail, where, url })),
      }));
    },
    suggest: (query: string) => {
      const typed = normalize(query);
      const near = words.map(word => ({ word, far: distance(typed, normalize(word)) })).filter(({ word, far }) => far <= Math.max(1, Math.floor(Math.min(typed.length, word.length) / 3))).toSorted((a, b) => a.far - b.far).filter(({ word }, at, sorted) => sorted.findIndex(one => normalize(one.word) === normalize(word)) === at).slice(0, 3).map(({ word }) => word);
      return near.length ? near : language === 'ar' ? ['زر', 'جدول', 'تاريخ'] : ['button', 'grid', 'date'];
    },
  };
};
