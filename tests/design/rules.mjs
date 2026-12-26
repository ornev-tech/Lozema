/* The 24 design rules. Each one protects the shared design from styles that bypass it.
   A rule gets the text of one file and returns the places that break it. */
const COLOR = /#[0-9a-f]{3,8}\b(?![\w-])|\b(?:rgb|hsl|oklch|oklab|lab|lch|color)a?\(/i;
const NAMED_COLOR = /(?:^|[\s:,(])(?:red|blue|green|black|white|gray|grey|orange|yellow|purple|pink)(?=[\s;,)]|$)/i;
const RADIUS_PART = /^(0|50%|inherit|var\(--lozema-radius[\w-]*\))$/;

/** Custom properties a page may set on a shared part. They carry sizes and counts, never colors. */
const PAGE_PARAMETERS = new Set(['--lz-min', '--lz-width', '--lz-height', '--lz-columns', '--lz-value', '--lz-row']);

/** All declarations of a stylesheet. A "lint-ok: reason" comment inside a declaration lets that one pass. */
export function declarations(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, c => (/lint-ok:\s*\S/.test(c) ? '\u0001' : ' '));
  const out = [];
  for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const part of body.split(';')) {
      const colon = part.indexOf(':');
      if (colon < 1) continue;
      out.push({
        selector: selector.replaceAll('\u0001', '').trim(),
        name: part.slice(0, colon).replaceAll('\u0001', '').trim(),
        value: part.slice(colon + 1).replaceAll('\u0001', '').trim(),
        allowed: part.includes('\u0001'),
      });
    }
  }
  return out;
}

const css = test => text =>
  declarations(text)
    .filter(d => !d.allowed && test(d))
    .map(d => `${d.selector} { ${d.name}: ${d.value} }`);
const all = (pattern, pick = 0) => text => [...text.matchAll(pattern)].map(m => m[pick]);

export const RULES = [
  { id: 'css-raw-color', on: 'css', why: 'Colors come from tokens', plant: '.a{color:#123456}',
    find: css(d => !d.name.startsWith('--') && (COLOR.test(d.value) || (/color|background|border|shadow|fill|stroke|outline/.test(d.name) && NAMED_COLOR.test(d.value)))) },
  { id: 'css-token-definition', on: 'css', why: 'Only the token and theme files define tokens', plant: '.a{--lozema-accent:var(--lozema-link)}',
    find: css(d => d.name.startsWith('--lozema-')) },
  { id: 'css-font-size', on: 'css', why: 'Text sizes come from tokens', plant: '.a{font-size:17px}',
    find: css(d => d.name === 'font-size' && !/var\(--lozema-|inherit|^\d*\.?\d+em$/.test(d.value)) },
  { id: 'css-font-family', on: 'css', why: 'Fonts come from tokens', plant: '.a{font-family:Arial}',
    find: css(d => d.name === 'font-family' && !/var\(--lozema-|inherit/.test(d.value)) },
  { id: 'css-radius', on: 'css', why: 'Corners come from tokens', plant: '.a{border-radius:9px}',
    find: css(d => /border.*radius/.test(d.name) && !d.value.split(/\s+/).every(x => RADIUS_PART.test(x))) },
  { id: 'css-shadow', on: 'css', why: 'Elevation comes from tokens', plant: '.a{box-shadow:0 1px 2px currentColor}',
    find: css(d => d.name === 'box-shadow' && !/var\(--lozema-|^none/.test(d.value)) },
  { id: 'css-layer', on: 'css', why: 'Stacking order comes from tokens', plant: '.a{z-index:9999}',
    find: css(d => d.name === 'z-index' && !/var\(--lozema-layer|^-?\d$/.test(d.value)) },
  { id: 'css-physical-side', on: 'css', why: 'Start and end, never left and right', plant: '.a{margin-left:4px}',
    find: css(d => /^(margin|padding|border)-(left|right)|^(left|right)$/.test(d.name) || (/^(text-align|float|clear)$/.test(d.name) && /left|right/.test(d.value))) },
  { id: 'css-theme-name', on: 'css', why: 'Components never name a theme', plant: '[data-lz-theme=azure-dark] .a{opacity:1}',
    find: css(d => /data-lz-theme/.test(d.selector)) },
  { id: 'css-page-selector', on: 'css', why: 'No styles for one page only', plant: '.page-orders .a{opacity:1}',
    find: css(d => /\[data-(page|route)|\.(page|route|view)-(?!header)[\w-]+|body\.[\w-]+/.test(d.selector)) },
  { id: 'css-id-selector', on: 'css', why: 'No styles for one element only', plant: '#orders{opacity:1}',
    find: css(d => /#[a-z][\w-]*/i.test(d.selector)) },
  { id: 'css-important', on: 'css', why: 'Overrides stay rare', plant: '.a{opacity:1!important}',
    find: css(d => /!\s*important/.test(d.value)) },
  { id: 'css-raw-line', on: 'css', why: 'The width of a border comes from a token', plant: '.a{border:1px solid var(--lozema-border-subtle)}',
    find: css(d => /^border(-(block|inline)(-(start|end))?)?$/.test(d.name) && d.value.startsWith('1px ') && !/CanvasText|Highlight/.test(d.value)) },
  { id: 'css-raw-weight', on: 'css', why: 'The weight of letters comes from a token', plant: '.a{font-weight:700}',
    find: css(d => d.name === 'font-weight' && /^(\d+|bold|bolder|lighter|normal)$/.test(d.value) && !/@font-face/.test(d.selector)) },
  { id: 'css-raw-length', on: 'css', why: 'Sizes come from tokens', plant: '.a{padding:13px}',
    find: css(d => /^(margin|padding|gap|row-gap|column-gap|inset|inline-size|block-size|width|height|min-|max-)/.test(d.name) && (d.value.match(/\b\d+(\.\d+)?px\b/g) ?? []).some(x => Number.parseFloat(x) > 2)) },
  { id: 'css-unknown-token', on: 'any', why: 'Every token used is defined', plant: '.a{color:var(--lozema-nothing)}',
    find: (text, tokens) => [...new Set(all(/var\((--lozema-[\w-]+)/g, 1)(text))].filter(t => !tokens.has(t)) },
  { id: 'code-style-attribute', on: 'code', why: 'Code passes values to shared parts, it does not style', plant: 'const x = <div style={{ margin: 3 }} />;',
    find: text => all(/style=\{\{([^}]*)\}\}/g, 1)(text).filter(v => !v.split(',').filter(x => x.trim()).every(x => PAGE_PARAMETERS.has(x.split(':')[0].trim().replace(/['"[\]]/g, '')) && !COLOR.test(x))) },
  { id: 'code-style-script', on: 'code', why: 'Code does not set styles', plant: 'x.style.color = "x";',
    find: all(/\.style\.(?!setProperty\()\w+\s*=[^=;][^;]{0,50}|cssText\s*=[^;]{0,50}/g) },
  { id: 'code-style-tag', on: 'code', why: 'Pages bring no stylesheet of their own', plant: 'const x = <style>a</style>;',
    find: all(/<style\b|createElement\(['"]style|insertRule|adoptedStyleSheets/g) },
  { id: 'code-raw-color', on: 'code', why: 'Code contains no colors', plant: 'const x = <path fill="#ff0000" />;',
    find: all(/(?:fill|stroke|color|background)\w*\s*[=:]\s*\{?["'`](?:#[0-9a-f]{3,8}|(?:rgb|hsl|oklch)a?\([^)]*\))/gi) },
  { id: 'code-own-dialog', on: 'pages', why: 'One dialog, one toast, one tooltip: the shared ones', plant: 'x.showModal();',
    find: all(/createElement\(['"]dialog|<dialog\b|\bshowModal\(|(?<![.\w])(?:alert|confirm|prompt)\(/g) },
  { id: 'code-own-icon', on: 'pages', why: 'Icons come from the shared set', plant: 'const x = <svg />;',
    find: all(/<svg\b/g) },
  { id: 'code-own-grid', on: 'pages', why: 'Record lists use the shared table', plant: 'const x = <table role="grid" />;',
    find: all(/role="grid"/g) },
  { id: 'no-underline', on: 'any', why: 'Nothing in Lozema is underlined, also not under the pointer', plant: '.a:hover{text-decoration:underline}',
    find: all(/text-decoration(?:-line)?\s*:[^;}"']*\bunderline\b|textDecoration(?:Line)?\s*[:=]\s*["'`][^"'`]*\bunderline\b|(?<!\.)\btext-decoration-underline\b|<u(?=[\s>])/gi) },
];
