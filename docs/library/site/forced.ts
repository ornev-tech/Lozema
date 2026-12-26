/* Shows how a control looks under the pointer, with the focus or while it is pressed, without a pointer being there.
   Every rule of the style sheets for such a state is given a second name, an attribute, so the look comes from the components themselves. */
export type Forced = 'hover' | 'focus' | 'pressed';

const mark = 'data-site-forced';
const names: [RegExp, string][] = [
  [/:hover/g, 'hover'],
  [/:focus-visible/g, 'focus'],
  [/:focus-within/g, 'within'],
  [/:focus(?!-)/g, 'focus'],
  [/:active(?!-)/g, 'active'],
];
const renamed = (selector: string) => names.reduce((text, [state, word]) => text.replace(state, found => `:is(${found},[${mark}~=${word}])`), selector);

let isReady = false;
const prepare = () => {
  if (isReady) return;
  isReady = true;
  const look = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule && /:(hover|focus|active)/.test(rule.selectorText)) rule.selectorText = renamed(rule.selectorText);
      if ('cssRules' in rule) look(rule.cssRules as CSSRuleList);
    }
  };
  for (const sheet of document.styleSheets) look(sheet.cssRules);
};

const controls = 'button, input:not([type=hidden]), select, textarea, a[href], summary, [contenteditable=true], [tabindex="0"]';

export const firstControl = (place: Element) => place.querySelector<HTMLElement>(controls);

/** @returns whether there is a control that can have this state. */
export const force = (place: Element, state: Forced | null, on?: HTMLElement | SVGElement): boolean => {
  for (const one of place.querySelectorAll(`[${mark}]`)) one.removeAttribute(mark);
  if (state === null) return true;
  const control = on ?? firstControl(place);
  if (!control) return false;
  prepare();
  const own = { hover: 'hover', focus: 'focus within', pressed: 'hover active' }[state];
  const around = { hover: 'hover', focus: 'within', pressed: 'hover' }[state];
  control.setAttribute(mark, own);
  for (let one = control.parentElement; one && one !== place; one = one.parentElement) one.setAttribute(mark, around);
  /* A box and its label are one control: the look of a switch belongs to its label. */
  return true;
};
