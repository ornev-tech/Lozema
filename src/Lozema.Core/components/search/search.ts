/* Quick search over the whole application. It is a file of its own, which the frame loads when somebody opens it first. */
import { findIcon } from '../../icons/names';
import { formatNumber, iconMarkup, isLanguage, openModal, pieces, search, type Findable } from '../../index';

/* `@lozema/core/icon-names` in the package is this file. */
export { findIcon, registerIcons } from '../../icons/names';

/** What the server answers: groups in the order to show, each with its best hits first. It leaves out what the person may not open. */
export interface FoundGroup {
  /** Such as "Orders". */
  name: string;
  items: readonly FoundItem[];
}
export interface FoundItem {
  title: string;
  /** The same title in the other language. It shows when that is what matched. */
  other?: string | undefined;
  /** At the end of the line, such as a code. */
  detail?: string | undefined;
  /** Under the title, such as the place of a page. */
  where?: string | undefined;
  url: string;
  icon?: string | undefined;
}
export interface SearchOptions {
  /** Answers instead of `url`, for a page that knows everything already. Its answer also replaces the pages of the side menu. */
  find?: ((query: string) => readonly FoundGroup[] | Promise<readonly FoundGroup[]>) | undefined;
  /** Words to try when nothing was found. */
  suggest?: ((query: string) => readonly string[]) | undefined;
  /** Keeps the last searches of this person in this browser, under this name. Without it nothing is kept. */
  recent?: string | undefined;
  /** Asked with `?q=`. Answers with JSON: a list of `FoundGroup`. Without it, only pages and commands are found. */
  url?: string | undefined;
}

interface Entry extends Findable {
  where?: string | undefined;
  icon?: Element | string | undefined;
  run: () => void;
  /** The search stays open: another word, or more results. */
  stays?: boolean;
}
interface Group {
  name: string;
  entries: readonly Entry[];
}

const texts = {
  ar: { title: 'البحث السريع', label: 'ابحث بالعربية أو الإنجليزية', results: 'النتائج', count: 'عدد النتائج: #', pages: 'الصفحات', commands: 'الأوامر', recent: 'آخر ما بحثت عنه', instead: 'جرّب بدلًا منها', all: 'عرض كل النتائج: #', none: 'لا توجد نتائج', hint: 'جرّب كلمة أقصر أو رقمًا، بأي من اللغتين.', failed: 'تعذر البحث في السجلات. حاول مرة أخرى بعد قليل.', loading: 'جارٍ البحث', close: 'إغلاق' },
  en: { title: 'Quick search', label: 'Search in Arabic or English', results: 'Results', count: 'Results: #', pages: 'Pages', commands: 'Commands', recent: 'Your last searches', instead: 'Try instead', all: 'Show all results: #', none: 'No results', hint: 'Try a shorter word or a number, in either language.', failed: 'The records could not be searched. Try again in a moment.', loading: 'Searching', close: 'Close' },
};
const TYPING_MS = 200;
/** In each group while something is typed. */
const MOST = 5;
/** Of what `find` answers, until all are asked for. */
const FIRST = 10;
const KEPT_SEARCHES = 5;

const make = <Name extends keyof HTMLElementTagNameMap>(name: Name, className = '', text = ''): HTMLElementTagNameMap[Name] => {
  const element = document.createElement(name);
  if (className) element.className = className;
  element.textContent = text;
  return element;
};

/** A real link is pressed, so that a page with unsaved changes can still ask. */
const goTo = (url: string) => {
  const link = make('a');
  link.href = url;
  if (!/^https?:$/.test(link.protocol)) return;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
};

/* Pages and commands stand on the page already, and the server wrote only those that the person may use. */
const entryOf = (element: HTMLElement, title: string, where?: string): Entry => ({
  title,
  other: element.dataset['lzOther'] ?? '',
  also: element.dataset['lzWords'] ?? '',
  where,
  icon: element.querySelector('.lz-icon') ?? undefined,
  run: () => element.click(),
});
const pagesOf = (): Entry[] => {
  let section = '';
  const found: Entry[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('.lz-areas > a:has(> span), .lz-nav :is(a, h2, h3)')) {
    if (element.tagName !== 'A') section = element.textContent.trim();
    else found.push(entryOf(element, element.querySelector(':scope > span:not(.lz-badge)')?.textContent.trim() ?? '', section));
  }
  return found;
};
const commandsOf = (): Entry[] => {
  const found = new Map<string, Entry>();
  for (const element of document.querySelectorAll<HTMLElement>('[data-lz-command]')) {
    const title = element.dataset['lzCommand'] || element.textContent.trim();
    /* The same command may stand in two lists of the header. */
    if (!found.has(title)) found.set(title, entryOf(element, title));
  }
  return [...found.values()];
};

const marked = (text: string, query: string): HTMLElement => {
  const box = make('bdi');
  for (const piece of pieces(text, query)) box.append(piece.found ? make('mark', '', piece.text) : piece.text);
  return box;
};

const readRecent = (name: string | undefined): string[] => {
  try {
    const all: unknown = JSON.parse((name && localStorage.getItem(name)) || '[]');
    return Array.isArray(all) ? all.filter(one => typeof one === 'string').slice(0, KEPT_SEARCHES) : [];
  } catch {
    /* No storage, or something else stands there. */
    return [];
  }
};
const keepRecent = (name: string | undefined, query: string) => {
  if (!name || query.length < 2) return;
  try {
    localStorage.setItem(name, JSON.stringify([query, ...readRecent(name).filter(one => one !== query)].slice(0, KEPT_SEARCHES)));
  } catch {
    /* A browser without storage simply forgets. */
  }
};

/** Opens the search over the page. Arrow keys choose, Enter opens, Escape or a press beside it closes. */
export const openSearch = ({ url, find, suggest, recent }: SearchOptions = {}): void => {
  /* The shell asks for it only while nothing is open. One that the browser closed by itself may still stand here, because it says so only in a moment. */
  document.querySelector('.lz-search')?.dispatchEvent(new Event('close'));
  const { lang } = document.documentElement;
  const language = isLanguage(lang) ? lang : 'ar';
  const t = texts[language];
  const [pages, commands] = [pagesOf(), commandsOf()];

  const dialog = make('dialog', 'lz-dialog lz-search lz-arrive');
  dialog.setAttribute('aria-label', t.title);
  const box = make('div', 'lz-box');
  box.innerHTML = `<span class="lz-search-sign">${iconMarkup('search')}</span>`;
  const input = make('input', 'lz-input');
  input.dir = 'auto';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = t.label;
  input.enterKeyHint = 'go';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-label', t.label);
  input.setAttribute('aria-controls', 'lz-found');
  input.setAttribute('aria-autocomplete', 'list');
  const closer = make('button', 'lz-btn lz-btn-quiet lz-btn-icon');
  closer.type = 'button';
  closer.setAttribute('aria-label', t.close);
  closer.innerHTML = iconMarkup('x');
  box.append(input, closer);
  const list = make('div', 'lz-found');
  list.id = 'lz-found';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', t.results);
  const note = make('div', 'lz-search-note');
  const spoken = make('output', 'lz-sr');
  dialog.append(box, list, note, spoken);
  document.body.append(dialog);

  let options: { element: HTMLElement; entry: Entry }[] = [];
  let active = 0;
  let released: Promise<void> | undefined;
  let asked: AbortController | null = null;
  let timer = 0;

  const show = (index: number) => {
    active = index;
    options.forEach(({ element }, i) => {
      element.classList.toggle('lz-option-active', i === index);
      element.setAttribute('aria-selected', String(i === index));
    });
    const current = options[index]?.element;
    current?.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', current?.id ?? '');
    input.setAttribute('aria-expanded', String(options.length > 0));
  };
  const optionOf = (entry: Entry, query: string) => {
    const element = make('div', 'lz-item lz-option');
    element.id = `lz-found-${options.length}`;
    element.setAttribute('role', 'option');
    const icon = typeof entry.icon === 'string' ? findIcon(entry.icon) : entry.icon?.cloneNode(true);
    if (icon instanceof Node) element.append(icon);
    else if (icon) element.innerHTML = iconMarkup(icon);
    else element.append(make('span', 'lz-item-space'));
    const words = make('span', 'lz-found-text');
    words.append(marked(entry.title, query));
    const title = !query || pieces(entry.title, query).some(piece => piece.found);
    const under = make('span', 'lz-muted');
    if (!title && entry.other && pieces(entry.other, query).some(piece => piece.found)) under.append(marked(entry.other, query));
    if (entry.where) under.append(under.childNodes.length ? ' · ' : '', make('bdi', '', entry.where));
    if (under.childNodes.length) words.append(under);
    element.append(words);
    if (entry.detail) {
      const detail = make('span', 'lz-item-end lz-muted');
      detail.append(marked(entry.detail, query));
      element.append(detail);
    }
    options.push({ element, entry });
    return element;
  };
  type State = 'ready' | 'loading' | 'failed';
  const draw = (query: string, groups: readonly Group[], state: State) => {
    const chosen = state === 'ready' ? options[active]?.entry : undefined;
    options = [];
    list.replaceChildren(
      ...groups.filter(group => group.entries.length).map((group, i) => {
        const part = make('div');
        part.setAttribute('role', 'group');
        part.setAttribute('aria-labelledby', `lz-found-group-${i}`);
        const name = make('div', 'lz-found-group', group.name);
        name.id = `lz-found-group-${i}`;
        part.append(name, ...group.entries.map(entry => optionOf(entry, query)));
        return part;
      }),
    );
    note.replaceChildren();
    if (state === 'failed') note.append(make('span', 'lz-found-failed', t.failed));
    else if (!options.length) note.append(...(state === 'loading' ? [t.loading] : [make('strong', '', t.none), make('span', 'lz-muted', t.hint)]));
    /* What the person moved to stays chosen when the records arrive under it. */
    show(Math.max(0, options.findIndex(option => option.entry === chosen)));
    spoken.textContent = !query || state === 'loading' ? '' : state === 'failed' ? t.failed : options.length ? t.count.replace('#', formatNumber(options.length, { language })) : t.none;
  };

  const type = (text: string) => (): void => {
    input.value = text;
    update();
  };
  const tries = (name: string, all: readonly string[], icon: string): Group => ({ name, entries: all.map(title => ({ title, icon, run: type(title), stays: true })) });
  const entries = (items: readonly FoundItem[]) => items.map(({ url: to, ...item }): Entry => ({ ...item, run: () => goTo(to) } as Entry));
  /** The first ones over all groups, and a last line that shows the others. */
  const firstOf = (groups: readonly Group[], query: string): Group[] => {
    const total = groups.reduce((sum, group) => sum + group.entries.length, 0);
    let left = FIRST;
    const first = groups.map(group => {
      const some = group.entries.slice(0, left);
      left -= some.length;
      return { ...group, entries: some };
    });
    if (total <= FIRST) return first;
    const last = first.findLast(group => group.entries.length)!;
    last.entries = [...last.entries, { title: t.all.replace('#', formatNumber(total, { language })), icon: 'down', stays: true, run: () => { draw(query, groups, 'ready'); show(FIRST); } }];
    return first;
  };
  const orInstead = (query: string, groups: Group[]) => (suggest && !groups.some(group => group.entries.length) ? [tries(t.instead, suggest(query), 'search')] : groups);

  const ask = async (query: string, near: Group[]) => {
    const control = new AbortController();
    asked = control;
    let found: Group[] | undefined;
    try {
      if (find) found = firstOf((await find(query)).map(({ name, items }) => ({ name, entries: entries(items) })), query);
      else {
        const address = new URL(url ?? '', document.baseURI);
        address.searchParams.set('q', query);
        const answer = await fetch(address, { signal: control.signal, headers: { Accept: 'application/json' } });
        if (answer.ok) found = ((await answer.json()) as FoundGroup[]).map(({ name, items }) => ({ name, entries: entries(items) }));
      }
    } catch {
      /* Shown below, unless nobody waits any more. */
    }
    /* A new list would take the option away between the press and its release, and the press would do nothing. */
    await released;
    if (!control.signal.aborted) draw(query, orInstead(query, find ? [...(found ?? []), ...near] : near.concat(found ?? [])), found ? 'ready' : 'failed');
  };
  const update = () => {
    const query = input.value.trim();
    clearTimeout(timer);
    asked?.abort();
    active = 0;
    options = [];
    const near = [tries(t.recent, query ? [] : readRecent(recent), 'history'), { name: t.pages, entries: query ? (find ? [] : search(pages, query).slice(0, MOST)) : pages }, { name: t.commands, entries: query ? search(commands, query).slice(0, MOST) : commands }];
    const asks = (url || find) && query;
    draw(query, near, asks ? 'loading' : 'ready');
    if (asks) timer = window.setTimeout(() => void ask(query, near), find ? 0 : TYPING_MS);
  };

  const giveBack = openModal(dialog, document.activeElement);
  const close = () => {
    if (!dialog.isConnected) return;
    clearTimeout(timer);
    asked?.abort();
    giveBack();
    dialog.remove();
  };
  const run = (index: number) => {
    const entry = options[index]?.entry;
    if (!entry) return;
    if (entry.stays) entry.run();
    else {
      keepRecent(recent, input.value.trim());
      close();
      entry.run();
    }
  };
  input.addEventListener('input', update);
  input.addEventListener('keydown', event => {
    /* Enter also ends a word that is still being composed. */
    if (event.isComposing) return;
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step && options.length) show((active + step + options.length) % options.length);
    else if (event.key === 'Enter') run(active);
    else return;
    event.preventDefault();
  });
  const at = (event: Event) => options.findIndex(({ element }) => event.target instanceof Node && element.contains(event.target));
  list.addEventListener('pointermove', event => {
    const index = at(event);
    if (index >= 0 && index !== active) show(index);
  });
  /* The focus stays in the field, where the keys are. */
  list.addEventListener('mousedown', event => {
    event.preventDefault();
    /* The click comes right after the release. A finger sends both at once. */
    released = new Promise(resolve => addEventListener('mouseup', () => setTimeout(resolve), { once: true }));
  });
  list.addEventListener('click', event => run(at(event)));
  closer.addEventListener('click', close);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', close);
  let isDownOutside = false;
  const isOutside = (event: MouseEvent) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom);
  };
  dialog.addEventListener('pointerdown', event => {
    isDownOutside = isOutside(event);
  });
  dialog.addEventListener('click', event => {
    if (isDownOutside && isOutside(event)) close();
  });
  update();
  input.focus();
};
