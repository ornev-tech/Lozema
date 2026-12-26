/* The guides of docs/guides as data for the website. The text exists once, as Markdown, in Arabic and in English. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked, Renderer } from 'marked';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const GUIDES = path.join(ROOT, 'docs/guides');
const ONLINE = 'https://github.com/Lozema/Lozema/blob/develop/';
const LANGUAGES = ['ar', 'en'];
/** The order of the menu: first for people who use Lozema, then for people who change it. */
export const ORDER = ['getting-started', 'docker', 'react', 'design-system', 'themes', 'arabic-rtl', 'accessibility', 'csharp', 'modules', 'serenity', 'architecture', 'developer', 'contributing-components', 'testing', 'versioning-migration', 'licenses'];

const escape = text => text.replace(/[&<>"]/g, one => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]);
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Markdown without the comments that only our own checks read. A comment inside of a code block is part of the code and stays. */
export const readMarkdown = (language, name) => fs.readFileSync(path.join(GUIDES, language, `${name}.md`), 'utf8').replace(/ *<!-- dependency-note -->/g, '');
/** The code blocks of a guide, with their language. */
export const codeOf = markdown => new Marked().lexer(markdown).filter(token => token.type === 'code').map(({ lang, text }) => ({ lang, text }));
/** The headings under the title, as `{ level, text }`. */
export const headingsOf = markdown => {
  const marked = new Marked();
  return marked.lexer(markdown).filter(token => token.type === 'heading' && token.depth > 1).map(({ depth, tokens }) => ({ level: depth, text: plain(marked, tokens) }));
};

const plain = (marked, tokens) => marked.parseInline(tokens.map(one => one.raw).join('')).replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, one) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[one]);

/** The address of a link on the website: another guide is a page there, every other file is read on GitHub. */
function address(href, language) {
  if (/^(https?:|#)/.test(href)) return href;
  const [file, part] = href.split('#');
  const end = part ? `#${part}` : '';
  if (!file.includes('/') && file.endsWith('.md')) return `${file.replace(/\.md$/, '.html')}${end}`;
  return `${ONLINE}${path.relative(ROOT, path.resolve(GUIDES, language, file)).split(path.sep).join('/')}${end}`;
}

function draw(language, name, ids) {
  const headings = [];
  const tables = new Map();
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const id = ids[headings.length];
        headings.push({ id, level: depth, text: plain(marked, tokens) });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      code: ({ text, lang }) => `<pre dir="ltr" data-language="${escape(lang ?? 'text')}" tabindex="0"><code>${escape(text)}</code></pre>\n`,
      /* A wide table scrolls by itself on a phone. It is named after its heading, and no two have the same name. */
      table(token) {
        const heading = headings.at(-1)?.text ?? '';
        const times = (tables.get(heading) ?? 0) + 1;
        tables.set(heading, times);
        return `<section class="lib-scroll" tabindex="0" aria-label="${escape(times > 1 ? `${heading} ${times}` : heading)}">${Renderer.prototype.table.call(this, token)}</section>\n`;
      },
      link({ href, tokens }) {
        /* The name of a file is the same in every language, and reads from left to right. */
        const isFile = /^[\w./-]+$/.test(plain(marked, tokens));
        return `<a href="${escape(address(href, language))}"${isFile ? ' lang="en" dir="ltr"' : ''}>${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  const markdown = readMarkdown(language, name);
  const tokens = marked.lexer(markdown);
  const [title, summary, ...rest] = tokens.filter(one => one.type !== 'space');
  if (title.type !== 'heading' || title.depth !== 1 || summary.type !== 'paragraph') throw new Error(`docs/guides/${language}/${name}.md has to begin with its title and one paragraph that says what it is for`);
  return { title: plain(marked, title.tokens), summary: plain(marked, summary.tokens), html: marked.parser(rest), headings };
}

/** Every guide in both languages. A heading has the same id in both, made of the English words, so a link survives a change of the language. */
export function readGuides() {
  return ORDER.map((name, order) => {
    const seen = new Map();
    const ids = headingsOf(readMarkdown('en', name)).map(({ text }) => {
      const id = slug(text);
      const times = (seen.get(id) ?? 0) + 1;
      seen.set(id, times);
      return times > 1 ? `${id}-${times}` : id;
    });
    const both = Object.fromEntries(LANGUAGES.map(language => [language, draw(language, name, ids)]));
    const of = key => Object.fromEntries(LANGUAGES.map(language => [language, both[language][key]]));
    return { name, order, title: of('title'), summary: of('summary'), html: of('html'), headings: of('headings') };
  });
}
