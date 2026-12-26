/* What can be wrong on a finished page of the library, whichever component it shows. tests/browser/library.test.ts looks at every page with it,
   and proves on a planted page that each fault is found. */

/** Names of things that are the same in every language. */
const SAME = ['Lozema', 'English', 'React', 'HTML', 'CSS', 'C#', 'JSON', 'Excel', 'PDF', 'CSV', '١٢٣', 'Enter', 'Escape', 'العربية', 'Chromium', '.NET 10'];

/** Dead links, broken pictures, empty examples, ids that stand twice and words in the wrong language, on the page that is open now.
    `exists` says whether an address of the same site has a file. */
export async function pageFaults(page, lang, exists) {
  const { links, faults } = await page.evaluate(({ lang: language, same }) => {
    const found = [];
    const examples = '.site-live, .site-looks, .site-themes, .site-scenes figure > :not(figcaption), .te-preview';
    const name = element => `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}`;
    const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
    const addresses = [...document.querySelectorAll('a[href]')].flatMap(link => {
      const to = new URL(link.href);
      if (to.origin !== location.origin) return [];
      if (to.pathname !== location.pathname) return [to.pathname];
      /* The links inside an example lead to invented records. */
      const at = decodeURIComponent(to.hash.slice(1));
      if (at && !link.closest(examples) && !ids.includes(at)) found.push(`the link #${at} leads nowhere`);
      return [];
    });
    /* Examples are drawn several times, and what is repeated there is the business of axe. */
    const own = [...document.querySelectorAll('[id]')].filter(element => !element.closest(examples)).map(element => element.id);
    for (const id of new Set(own.filter((one, at) => own.indexOf(one) !== at))) found.push(`the id ${id} stands twice`);
    for (const picture of document.images) if (picture.complete && !picture.naturalWidth) found.push(`the picture ${picture.src.slice(0, 80)} is broken`);
    for (const box of document.querySelectorAll('.site-live, .site-looks > figure, .site-themes [data-lz-theme]')) {
      const isDrawn = [...box.querySelectorAll('*')].some(element => {
        const { width, height } = element.getBoundingClientRect();
        return width > 1 && height > 1 && (element.matches('svg, img, canvas, input, iframe, [aria-hidden]') || element.innerText?.trim());
      });
      if (box.checkVisibility() && !isDrawn) found.push(`an example is empty: ${name(box)}`);
    }
    /* On an Arabic page a text without an Arabic letter is a forgotten translation, unless it is marked as a name or as English. */
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const { parentElement: element, data } = walk.currentNode;
      const text = data.replace(/[\u200e\u200f]/g, '').trim();
      if (!text || same.includes(text) || element.closest(`${examples}, script, style, noscript, code, pre, kbd, bdi, textarea, .lz-ltr`)) continue;
      /* The values of a property are code, in a list of choices too. */
      if (element.matches('option') && /^[a-z][\w-]*$/.test(text)) continue;
      if (element.closest('[lang]').lang !== language) continue;
      const isArabic = /[\u0600-\u06ff]/.test(text);
      const isLatin = /[a-z]{3}/i.test(text);
      if (language === 'ar' ? isLatin && !isArabic : isArabic && !isLatin) found.push(`not translated: ${name(element)} ${text.slice(0, 60)}`);
    }
    return { links: [...new Set(addresses)], faults: [...new Set(found)] };
  }, { lang, same: SAME });
  return [...faults, ...links.filter(address => !exists(decodeURI(address))).map(address => `the link ${address} is dead`)];
}

/** Components that an application can import and that no page of the library covers. */
export const withoutPage = (components, pages) => {
  const covered = new Set(pages.flatMap(one => [one.name, ...one.covers]));
  return Object.keys(components).filter(name => !covered.has(name));
};

/** Properties without a word in one of the two languages. */
export const withoutWords = (components, words) => Object.entries(components).flatMap(([part, { props }]) => props.flatMap(({ name, doc }) => {
  const key = `${part}.${name}` in words ? `${part}.${name}` : name;
  const own = words[key];
  if (!own) return [`${key}: no words`];
  const [ar, en] = typeof own === 'string' ? [own, doc] : own;
  return /[\u0600-\u06ff]/.test(ar) && en ? [] : [`${key}: a language is missing`];
}));
