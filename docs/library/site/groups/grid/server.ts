/* Invented orders, and a server that is played inside the page: the list sends its real requests, and this answers them. */
import { figuresOf } from '@lozema/bridge/list-summaries';
import { normalize } from '@lozema/core';

export type Status = 'new' | 'sent' | 'late' | 'done';
export interface Order {
  id: number;
  code: string;
  customer: string;
  city: string;
  date: string;
  status: Status;
  lines: number;
  total: number;
}
export type Language = 'ar' | 'en';
const names: Record<Language, { people: string[]; houses: string[]; cities: string[] }> = {
  ar: { people: ['منى', 'أحمد', 'آمال', 'يوسف', 'سارة', 'خالد', 'إيمان', 'باسم', 'هدى', 'عمر'], houses: ['الحربي', 'منصور', 'الشامي', 'العلي', 'القحطاني', 'سليمان', 'الزهراني'], cities: ['الرياض', 'جدة', 'القاهرة', 'الإسكندرية', 'دبي'] },
  en: { people: ['Mona', 'Ahmed', 'Amal', 'Yousef', 'Sara', 'Khaled', 'Eman', 'Basem', 'Huda', 'Omar'], houses: ['Alharbi', 'Mansour', 'Alshami', 'Alali', 'Alqahtani', 'Soliman', 'Alzahrani'], cities: ['Riyadh', 'Jeddah', 'Cairo', 'Alexandria', 'Dubai'] },
};
const statuses: readonly Status[] = ['new', 'sent', 'late', 'done'];
const DAY = 86_400_000;
const LAST_DAY = Date.parse('2026-12-22');

/** The same orders at every visit, however many. */
export const ordersOf = (count: number, language: Language): Order[] => {
  const { people, houses, cities } = names[language];
  return Array.from({ length: count }, (_, at) => ({
    id: 10_000 + count - at,
    code: `LZ-${10_000 + count - at}`,
    customer: `${people[(at * 7) % people.length]} ${houses[(at * 3) % houses.length]}`,
    city: cities[(at * 11 + Math.floor(at / 5)) % cities.length]!,
    date: new Date(LAST_DAY - Math.floor((at * 90) / count) * DAY).toISOString().slice(0, 10),
    status: statuses[(at * 5 + Math.floor(at / 3)) % statuses.length]!,
    lines: 1 + ((at * 13) % 6),
    total: 45 + ((at * 7919) % 4950) + (at % 4) * 0.25,
  }));
};

export interface Asked {
  ContainsText?: string;
  EqualityFilter?: Record<string, string | null>;
  Sort?: string[];
  Skip?: number;
  Take?: number;
}
/** What the search reads of an order. It is made once, so a search in many orders stays quick. */
const read = new WeakMap<Order, string>();
const textOf = (order: Order): string => {
  const known = read.get(order);
  if (known !== undefined) return known;
  const text = normalize(`${order.code} ${order.customer} ${order.city}`);
  read.set(order, text);
  return text;
};
/** What fits the search and the filter, in the wanted order. */
export const found = (orders: readonly Order[], { ContainsText: text = '', EqualityFilter: filter = {}, Sort: sort = [] }: Asked): Order[] => {
  const words = normalize(text).split(' ').filter(Boolean);
  const rows = orders.filter(order => (!filter['status'] || order.status === filter['status']) && (!words.length || words.every(word => textOf(order).includes(word))));
  if (!sort.length) return rows;
  const fields = sort.map(one => ({ field: one.replace(/ desc$/i, '') as keyof Order, sign: / desc$/i.test(one) ? -1 : 1 }));
  return rows.toSorted((a, b) => {
    for (const { field, sign } of fields) if (a[field] !== b[field]) return a[field] > b[field] ? sign : -sign;
    return 0;
  });
};

export type State = 'ready' | 'loading' | 'empty' | 'error';
const TAKES = 250;

/** Answers the requests of the list `Library/Order` in place of a server, after a moment. With the state `error` it fails until the list has said so, and the press on "Try again" is answered. Returns how to stop. */
export const playServer = (orders: readonly Order[], state: State): (() => void) => {
  const { fetch: real } = window;
  /* The framework reports a question that was taken back for a newer one as a promise that failed. That is no error; every other one stays in sight. */
  const hush = (event: PromiseRejectionEvent) => { if ((event.reason as { kind?: string } | null)?.kind === 'abort') event.preventDefault(); };
  window.addEventListener('unhandledrejection', hush);
  /* How often the list asks before its message is there depends on which of the two was ready first. */
  let fails = state === 'error';
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const ending = new AbortController();
  window.fetch = async (address, options) => {
    const [, action] = /\/Library\/Order\/(\w+)$/.exec(String(address)) ?? [];
    if (!action) return real(address, options);
    if (document.querySelector('.lz-grid-problem:not([hidden])')) fails = false;
    /* A question that was taken back ends at once with an error, as in the browser's own `fetch`, and so does one that is open when the list goes. Without that the framework waits for ever, and its invisible layer over the page stops every click. */
    await new Promise<void>((done, fail) => {
      const taken = () => fail(new DOMException('The question was taken back.', 'AbortError'));
      const signals = [ending.signal, ...(options?.signal ? [options.signal] : [])];
      if (signals.some(one => one.aborted)) return taken();
      for (const signal of signals) signal.addEventListener('abort', taken, { once: true });
      if (state !== 'loading') setTimeout(done, TAKES);
    });
    if (fails) {
      return json({ Error: { Code: 'Down', Message: document.documentElement.lang === 'ar' ? 'الخادم لا يرد الآن.' : 'The server does not answer now.' } }, 500);
    }
    const asked = JSON.parse(String(options?.body ?? '{}')) as Asked;
    const rows = state === 'empty' ? [] : found(orders, asked);
    if (action === 'Figures') {
      const get = figuresOf(rows);
      const of = (field: string) => Object.fromEntries((['sum', 'average', 'count', 'min', 'max'] as const).map(kind => [kind, get(kind, field)]));
      return json({ figures: { code: of('code'), date: { min: get('min', 'date'), max: get('max', 'date') }, lines: of('lines'), total: of('total') } });
    }
    if (action === 'Sum') return json({ total: rows.reduce((sum, { total }) => sum + total, 0) });
    const { Skip = 0, Take = 0 } = asked;
    return json({ Entities: rows.slice(Skip, Take ? Skip + Take : undefined), TotalCount: rows.length, Skip, Take });
  };
  return () => {
    window.fetch = real;
    ending.abort();
    /* A list that goes takes its last question back. The browser reports that once the promises have settled, which can be a few tasks later. */
    setTimeout(() => window.removeEventListener('unhandledrejection', hush), TAKES);
  };
};
