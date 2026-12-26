/** Rules of the framework's own stylesheets, which stand in the layer "framework". src/Lozema.Core/base/type.css and src/Lozema.Bridge/theme/ take each of them back, which bridge.test.ts proves on elements. */
export const TAKEN_BACK = ['a', 'abbr[title]', '.btn-link', '.text-decoration-underline', '.select2-result-selectable .select2-match, .select2-result-unselectable .select2-match'];

/** Everything on a page that is underlined now, or that a rule of any stylesheet would underline later, such as under the pointer.
    The owner's rule of 2026-12-24: nothing in Lozema is underlined. A line through a value (an old price, a finished task) is no underline. */
export const underlines = (page, known = TAKEN_BACK) => page.evaluate(taken => {
  const isLine = style => /underline/.test(`${style.textDecorationLine} ${style.webkitTextDecorationLine ?? ''}`);
  const found = new Set();
  for (const element of document.querySelectorAll('body, body *'))
    for (const part of [null, '::before', '::after'])
      if (isLine(getComputedStyle(element, part))) found.add(`${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${part ?? ''}: ${(element.textContent ?? '').trim().slice(0, 40)}`);
  const read = (rules, isFramework) => {
    for (const rule of rules) {
      if (rule.style && isLine(rule.style) && !(isFramework && taken.includes(rule.selectorText))) found.add(`rule ${rule.selectorText}`);
      if (rule.styleSheet) read(rule.styleSheet.cssRules, isFramework || rule.layerName === 'framework');
      if (rule.cssRules) read(rule.cssRules, isFramework);
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) read(sheet.cssRules, false);
  return [...found];
}, known);
