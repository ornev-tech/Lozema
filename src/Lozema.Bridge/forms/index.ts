import { adaptCalendars, readArabicDates } from './dates.ts';
import { captionOf, nameOf, steps } from './fields.ts';
import type { Framework } from './framework.ts';
import { readArabicNumbers } from './numbers.ts';
import { describeTabs } from './tabs.ts';

const done = new WeakSet<Document>();

/** Adapts every form, editor and toolbar of the page, the ones that come later included. A second call does nothing. */
export function adaptForms(framework: Framework, page: Document = document): void {
  if (done.has(page)) return;
  done.add(page);
  /* As a label, the message of an error would become a part of the field's name. */
  framework.Validator.defaults.errorElement = 'span';
  readArabicNumbers(page, framework);
  readArabicDates(page);
  adaptCalendars(framework, page, input => nameOf(captionOf(input)));

  const all = [...steps(framework), ['.property-tabs', describeTabs] as const];
  const repair = (root: Element, inside = true) => {
    for (const [selector, step] of all) {
      if (root.matches(selector)) step(root as HTMLElement);
      if (inside) for (const part of root.querySelectorAll<HTMLElement>(selector)) step(part);
    }
  };
  repair(page.documentElement);

  new MutationObserver(records => {
    const roots = new Set<Element>();
    for (const { target, type, addedNodes } of records) {
      /* The rows of a table change with every scroll, and hold no form. */
      if (!(target instanceof Element) || !target.isConnected || target.closest('.slick-container')) continue;
      const part = target.closest('.field, .lz-field, .property-tabs, .category');
      if (part) roots.add(part);
      else if (type === 'attributes') repair(target, false);
      else for (const node of addedNodes) if (node instanceof Element) roots.add(node);
    }
    for (const root of roots) repair(root);
  }).observe(page.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'title', 'aria-activedescendant', 'aria-describedby', 'aria-invalid'] });
}

export type { Framework } from './framework.ts';
