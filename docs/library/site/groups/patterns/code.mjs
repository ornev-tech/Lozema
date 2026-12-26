/* The code to copy for each page pattern. It is made from the files of the live examples, so the two cannot differ:
   the pattern and the helpers it uses become one file, and t('عربي', 'English') becomes the words of the page. */
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const admin = file => read(`../../../../../examples/Lozema.Admin/${file}`).replace(/^\uFEFF/, '').trimEnd();

/** The files that a pattern takes in, each after those it needs itself. */
const filesOf = (name, found = new Map()) => {
  if (found.has(name)) return found;
  const file = ['tsx', 'ts'].map(ending => `./${name}.${ending}`).find(one => fs.existsSync(new URL(one, import.meta.url)));
  const source = read(file);
  found.set(name, null);
  for (const [, other] of source.matchAll(/^import .* from '\.\/([\w-]+)';$/gm)) filesOf(other, found);
  /* Set again, so that it stands after what it needs. */
  found.delete(name);
  found.set(name, source);
  return found;
};

const TOP = /^(export |const |function |interface |type )/;
const nameOf = piece => /^(?:export )?(?:const|function|interface|type) (\w+)/m.exec(piece)[1];
/** The declarations of a file, each with the comment above it. */
const piecesOf = source => {
  const pieces = [];
  let comment = [];
  for (const line of source.split('\n')) {
    if (/^import |^\/\*\* @jsxImportSource/.test(line)) comment = [];
    else if (TOP.test(line)) {
      pieces.push([...comment, line]);
      comment = [];
    } else if (/^(\/\*|\/\/|   \S)/.test(line) && (/^\/[*/]/.test(line) || comment.length)) comment.push(line);
    else if (line === '') comment = [];
    else pieces.at(-1).push(line);
  }
  return pieces.map(lines => lines.join('\n'));
};

const TEXT = "('(?:[^'\\\\]|\\\\.)*')";
const PAIR = `${TEXT}, ${TEXT}`;
/** The words of one language in place of the pairs, and no `t` any more. */
const inOne = (code, lang) => {
  const one = (ar, en) => (lang === 'ar' ? ar : en);
  const plain = (ar, en) => one(ar, en).slice(1, -1);
  return code
    .replace(/ data-shows="[^"]*"/g, '')
    .replace(/^ *(\/\/|\{?\/\*) oxlint-disable.*\n/gm, '')
    .replace(new RegExp(`\\[${PAIR}\\](?! as const)`, 'g'), (all, ar, en) => (/[\u0600-\u06ff]/.test(ar) || ar === en ? one(ar, en) : all))
    .replace(/\bBoth\b/g, 'string')
    .replace(/\bt\(\.\.\.([^()]+)\)/g, '$1')
    .replace(new RegExp(`=\\{t\\(${PAIR}\\)\\}`, 'g'), (_, ar, en) => `="${plain(ar, en)}"`)
    .replace(new RegExp(`\\$\\{t\\(${PAIR}\\)\\}`, 'g'), (_, ar, en) => plain(ar, en))
    .replace(new RegExp(`\\{t\\(${PAIR}\\)\\}`, 'g'), (_, ar, en) => plain(ar, en))
    .replace(new RegExp(`\\bt\\(${PAIR}\\)`, 'g'), (_, ar, en) => one(ar, en))
    .replace(/ t=\{t\}/g, '')
    .replace(/\bt: Words(; |, )?/g, '')
    .replace(/\{ t(, | )/g, '{ ')
    .replace(/\((t)(, |\))/g, (_, __, after) => (after === ')' ? '()' : '('))
    .replace(/^ {2};?\n/gm, '')
    .replace(/\n{3,}/g, '\n\n');
};

const importsOf = (sources, code) => {
  const modules = new Map();
  for (const source of sources)
    for (const [, isType, names, from] of source.matchAll(/^import (type )?\{ (.*) \} from '([^.'][^']*)';$/gm)) {
      const all = modules.get(from) ?? modules.set(from, new Map()).get(from);
      for (const written of names.split(', ')) {
        const name = written.replace(/^type /, '');
        /* A name that one file takes as a type may be a component in another. */
        if (new RegExp(`\\b${name}\\b`).test(code)) all.set(name, (all.get(name) ?? true) && (Boolean(isType) || written !== name));
      }
    }
  const sorted = [...modules].filter(([, names]) => names.size).toSorted(([a], [b]) => a.localeCompare(b));
  return sorted.map(([from, names]) => `import { ${[...names].toSorted(([a], [b]) => a.localeCompare(b)).map(([name, isType]) => (isType ? `type ${name}` : name)).join(', ')} } from '${from}';`).join('\n');
};

/** One pattern as a file that compiles by itself. */
export const reactOf = (name, lang) => {
  const sources = [...filesOf(name).values()];
  const pieces = sources.flatMap(source => piecesOf(source)).map(piece => ({ name: nameOf(piece), code: inOne(piece, lang).trim() }));
  /* Only what the page really uses. */
  const used = new Set([name]);
  for (let before = 0; before !== used.size;) {
    before = used.size;
    for (const piece of pieces) if (used.has(piece.name)) for (const other of pieces) if (new RegExp(`\\b${other.name}\\b`).test(piece.code.replace(/^\/\*.*$/gm, ''))) used.add(other.name);
  }
  const body = pieces.filter(piece => used.has(piece.name)).map(piece => (piece.name === name ? piece.code : piece.code.replace(/^export /m, ''))).join('\n\n');
  const imports = importsOf(sources, body);
  const note = imports.includes('/simple-table') ? '\n/* The page also loads the styles: lozema-simple-table.css */' : '';
  return `${imports}${note}\n\n${body}\n`;
};

/** The layout rules whose classes stand in the code. */
const styles = read('./style.css');
export const cssOf = react => {
  const used = new Set(react.match(/\bpattern[\w-]*/g));
  const isUsed = selector => [...selector.matchAll(/\.(pattern[\w-]*)/g)].some(([, one]) => used.has(one));
  const lines = styles.split('\n');
  const kept = [];
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at];
    if (line.startsWith('@media') && !line.endsWith('} }')) {
      const end = lines.indexOf('}', at);
      const inside = lines.slice(at + 1, end).filter(isUsed);
      if (inside.length) kept.push(line, ...inside, '}');
      at = end;
    } else if (line.startsWith('.') || line.startsWith('@media') ? isUsed(line) : false) kept.push(line);
  }
  return `${kept.join('\n')}\n`;
};

/** A real file of the example application, with its place above it. */
const file = (address, sign = '//') => `${sign === '//' ? `// examples/Lozema.Admin/${address}` : `@* examples/Lozema.Admin/${address} *@`}\n${admin(address)}\n`;
const files = (...addresses) => addresses.map(one => file(one, one.endsWith('.cshtml') ? '@' : '//')).join('\n');

const from = {
  DashboardPattern: ['Dashboard', { csharp: ['Modules/Dashboard/DashboardEndpoint.cs'] }],
  ListPattern: ['ListPage', { csharp: ['Modules/Sales/Orders/OrderRow.cs'] }],
  RecordPattern: ['RecordPage', { csharp: ['Modules/Sales/Products/ProductPage.cs', 'Modules/Sales/Products/ProductSaveHandler.cs'] }],
  SplitViewPattern: ['SplitView', {}],
  SettingsPattern: ['SettingsPage', { csharp: ['Modules/Settings/SystemSettingsController.cs', 'Modules/Settings/SystemSettings.cshtml'] }],
  UsersPattern: ['UsersPage', { csharp: ['Modules/Administration/Users/UserSaveHandler.cs'] }],
  RolesPattern: ['RolesPage', { csharp: ['Modules/Administration/Roles/RoleRow.cs', 'Modules/Administration/Roles/RoleEndpoint.cs'] }],
  TextsPattern: ['TextsPage', { serenity: ['Modules/Texts/TextDialog.ts'], csharp: ['Modules/Texts/TextColumns.cs'] }],
  AuditPattern: ['AuditPage', { serenity: ['Modules/Audit/AuditGrid.tsx'], csharp: ['Modules/Audit/AuditPage.cs'] }],
  SignInPattern: ['SignInPage', { csharp: ['Modules/Administration/Account/AccountController.cs', 'Modules/Administration/Account/SignIn.cshtml'] }],
  SecondFactorPattern: ['SecondFactorPage', { csharp: ['Modules/Administration/SecondFactor/SecondFactor.cshtml'] }],
  AccountPattern: ['AccountPage', { csharp: ['Modules/Administration/Account/Sessions.cshtml'] }],
  ReportPattern: ['ReportPage', { csharp: ['Modules/Reports/ReportsPage.cs'] }],
  DashboardEditorPattern: ['DashboardEditor', { csharp: ['Modules/Dashboard/DashboardBoards.cs'] }],
  JobsPattern: ['JobsPage', { csharp: ['Modules/Jobs/HouseKeeping.cs'] }],
};

export const code = Object.fromEntries(Object.entries(from).map(([page, [name, { serenity, csharp }]]) => [page, {
  react: lang => reactOf(name, lang),
  css: lang => cssOf(reactOf(name, lang)),
  ...(serenity ? { serenity: files(...serenity) } : {}),
  ...(csharp ? { csharp: files(...csharp) } : {}),
}]));
