/** @jsxImportSource react */
import { useCallback, useEffect, useState } from 'react';

const TOKEN = /var\((--lozema-[\w-]+)/g;
/* `:hover` and `::before` match nothing by themselves, but their rules belong to the component too. */
const PSEUDO = /::?[a-z-]+(\((?:[^()]|\([^()]*\))*\))?/g;

const rulesIn = (rules: CSSRuleList): CSSStyleRule[] => [...rules].flatMap(rule => (rule instanceof CSSStyleRule ? [rule, ...rulesIn(rule.cssRules)] : rule instanceof CSSMediaRule && rule.media.mediaText === 'print' ? [] : 'cssRules' in rule ? rulesIn(rule.cssRules as CSSRuleList) : []));
const isFor = (selector: string, elements: Element[]) => {
  const plain = selector.replace(PSEUDO, '').trim();
  try {
    return plain !== '' && elements.some(element => element.matches(plain));
  } catch {
    /* A selector that cannot stand without its pseudo class. */
    return false;
  }
};
/* The rules of the library itself, of the page patterns and of the examples in a frame, but not those of this site. */
const OWN = /\.(lz-|pattern|frame)/;
const isColor = (value: string) => CSS.supports('color', value);

/** The tokens in the style rules of a component, found on the page itself, so the list is never out of date. */
const tokensOf = (place: Element) => {
  const elements = [...place.querySelectorAll('*')];
  const names = new Set<string>();
  for (const sheet of document.styleSheets) {
    if (sheet.media.mediaText === 'print') continue;
    for (const rule of rulesIn(sheet.cssRules)) {
      if (OWN.test(rule.selectorText) && isFor(rule.selectorText, elements)) for (const [, name] of rule.cssText.matchAll(TOKEN)) names.add(name!);
    }
  }
  return [...names].toSorted();
};

function Swatch({ name }: { name: string }) {
  const paint = useCallback((element: HTMLSpanElement | null) => element?.style.setProperty('--lz-swatch', `var(${name})`), [name]);
  return <span ref={paint} className="site-swatch" aria-hidden="true" />;
}

export function Tokens({ t }: { t: (ar: string, en: string) => string }) {
  const [names, setNames] = useState<string[] | null>(null);
  useEffect(() => {
    const place = document.querySelector('.site-live, .site-live-frame');
    if (!(place instanceof HTMLIFrameElement)) {
      /* The style sheets are there before this script runs. */
      // oxlint-disable-next-line react/set-state-in-effect -- the page is read once it is drawn
      if (place) setNames(tokensOf(place));
      return undefined;
    }
    /* A whole page stands in a frame. It uses the same style sheets, so its elements can be compared with those of this page. */
    const watching = new MutationObserver(() => read());
    const read = () => {
      const stage = place.contentDocument?.querySelector('.site-stage');
      if (!stage?.firstElementChild) return;
      watching.disconnect();
      setNames(tokensOf(stage));
    };
    const loaded = () => {
      watching.observe(place.contentDocument!.body, { childList: true, subtree: true });
      read();
    };
    place.addEventListener('load', loaded);
    return () => {
      place.removeEventListener('load', loaded);
      watching.disconnect();
    };
  }, []);
  if (!names) return null;
  if (!names.length) return <p>{t('لا يستخدم رموزًا بنفسه.', 'It uses no tokens of its own.')}</p>;
  const styles = getComputedStyle(document.documentElement);
  return (
    <>
      <p className="lz-muted">{t('تتغير قيمها مع المظهر. تشمل ما يظهر داخل المثال أيضًا، مثل الزر داخل مربع الحوار.', 'Their values change with the theme. What stands inside the example is counted too, such as a button in a dialog.')}</p>
      <ul className="site-tokens">
        {names.map(name => <li key={name}>{isColor(styles.getPropertyValue(name).trim()) ? <Swatch name={name} /> : null}<code className="lz-ltr">{name}</code></li>)}
      </ul>
    </>
  );
}
