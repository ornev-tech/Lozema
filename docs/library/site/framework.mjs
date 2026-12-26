/* Examples for the admin framework and for C#, one file for each page in framework/. They are real files:
   the type check reads the TypeScript, tests/browser/library-framework.test.ts runs it with the framework,
   and tests/dotnet/Lozema.Admin.Tests compiles the C# and asks the framework for its forms. */
import fs from 'node:fs';
import path from 'node:path';

const TEXT = String.raw`(["'])((?:(?!\1)[^\\]|\\.)*)\1 /\* (.*?) \*/`;
// 'Arabic' /* English */ in a file becomes the words of one language.
export const inLanguage = (code, lang) => code.replace(new RegExp(TEXT, 'g'), (_, sign, ar, en) => `${sign}${lang === 'ar' ? ar : en}${sign}`);

/* A longer file shows a page and not a component. The reader finds it under "In the application itself". */
const LONGEST = 100;

/* Files of the example application for what a search for the component does not find, with the piece to show when the file has more in it. */
const APPLICATION = 'examples/Lozema.Admin';
const SHELL = 'Host/Views/_Shell.cshtml';
const files = {
  serenity: {
    ColumnFilter: ['Modules/Shared/ListTools.tsx'],
    GroupingBar: ['Modules/Shared/ListTools.tsx'],
    QueryBar: ['Modules/Shared/conditions.ts'],
    InlineEdit: ['Modules/Sales/Products/writePrices.ts'],
    RecordPanel: ['Modules/Sales/Orders/OrderBeside.tsx'],
    SessionNotice: ['Modules/Administration/Account/sessionNotice.tsx'],
  },
  csharp: {
    CodeInput: ['Modules/Administration/SecondFactor/SecondStep.cshtml'],
    Footer: [SHELL, '    <footer', '</footer>'],
    HeaderBar: [SHELL, '<header', '\n</header>'],
    IconRail: [SHELL, '    <nav class="lz-areas"', '\n    </nav>'],
    MobileDrawer: [SHELL, '  <aside class="lz-side', '\n  </aside>'],
    PasswordStrength: ['Modules/Administration/PeoplePages.cs', '    private IEnumerable<PasswordRule> PasswordRules()', '\n    }'],
    Print: ['Host/Views/_Document.cshtml', '  <link rel="stylesheet" media="print"', '>'],
    QuickSearch: ['Host/Services/RecordSearchController.cs'],
    SkipLink: [SHELL, '<a class="lz-skip"', '</a>'],
    UserMenu: [SHELL, '        <div class="lz-pop lz-list-pop" id="shell-account"', '\n        </div>'],
  },
};

/** Why a page has neither, for "What does not apply here". */
export const without = [
  'ليس في إطار الإدارة ما يقابل هذا المكوّن، ولا شيء منه يُكتب بلغة C#. يُستخدم كما هو في مثال React، داخل صفحات الإطار أيضًا.',
  'The administration framework has no counterpart of this component, and none of it is written in C#. It is used as in the React example, inside pages of the framework too.',
];

/** Pages that look as if they had a counterpart, and why the example is left out all the same. */
export const withoutOwn = {
  TreeSelect: [
    'شجرة إطار الإدارة تختار أكثر من عنصر، ومثالها في صفحة `TreeMultiSelect`. لاختيار واحد يُستخدم هذا المكوّن كما هو في مثال React.',
    'The tree of the administration framework chooses several entries. Its example is on the page of `TreeMultiSelect`. For one entry this component is used as in the React example.',
  ],
};

/** `application` are the files that use React components, the smallest first. */
export const openFramework = (root, application) => {
  const read = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
  const own = (name, ending) => read(path.join(root, 'docs/library/site/framework', `${name}.${ending}`));
  const real = (name, language) => {
    if (!(name in files[language])) return null;
    const [address, from, to] = files[language][name];
    const file = `${APPLICATION}/${address}`;
    let code = read(path.join(root, file));
    if (from) {
      const start = code.indexOf(from), end = code.indexOf(to, start);
      if (start < 0 || end < 0) throw new Error(`${name}: ${file} has no piece from ${from.trim()} on. Correct docs/library/site/framework.mjs`);
      const piece = code.slice(start, end + to.length).split('\n');
      const inset = /^ */.exec(piece[0])[0].length;
      code = `${piece.map(line => line.slice(Math.min(inset, /^ */.exec(line)[0].length))).join('\n')}\n`;
    }
    return `${file.endsWith('.cshtml') ? `@* ${file} *@` : `// ${file}`}\n${code}`;
  };
  const found = name => {
    for (const { file, names } of application) {
      if (!names.has(name)) continue;
      const code = read(path.join(root, file));
      if (/ from '@(serenity-is|lozema\/bridge)/.test(code) && new RegExp(`<${name}\\b`).test(code) && code.split('\n').length <= LONGEST) return `// ${file}\n${code}`;
    }
    return null;
  };
  return (page, lang) => {
    /* Two pages for one component. */
    const name = page === 'ThemeProvider' ? 'LozemaProvider' : page;
    const [serenity, csharp] = [own(name, 'ts') ?? own(name, 'tsx') ?? real(name, 'serenity') ?? found(name), own(name, 'cs') ?? real(name, 'csharp')];
    return { ...(serenity ? { serenity: inLanguage(serenity, lang) } : {}), ...(csharp ? { csharp: inLanguage(csharp, lang) } : {}) };
  };
};
