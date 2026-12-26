/* Writes the page with all components, which the theme editor shows in a frame. Called by docs/library/site/make.mjs. */
import fs from 'node:fs';
import path from 'node:path';

const titles = { ar: ['rtl', 'كل المكونات'], en: ['ltr', 'All components'] };

/** `out` is the folder of the site, `tags` are those of its styles and scripts, `later` the style sheets of the parts that come after the others. */
export const makePreview = (out, tags, later) => {
  for (const [lang, [dir, title]] of Object.entries(titles)) {
    fs.mkdirSync(path.join(out, lang, 'stage'), { recursive: true });
    fs.writeFileSync(path.join(out, lang, 'stage/all-components.html'), `<!doctype html>
<html lang="${lang}" dir="${dir}" data-lz-theme="azure-accessible">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
${tags}
</head>
<body><main class="te-everything" data-everything data-later="${later.join(' ')}"></main><noscript>JavaScript</noscript></body>
</html>
`);
  }
};
