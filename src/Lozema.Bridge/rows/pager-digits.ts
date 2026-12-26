const ZERO = 0x0660;
/** `1,250.5` as it is read in Arabic digits: `١٬٢٥٠٫٥`. A point or a comma counts only between two digits. */
export const arabicDigits = (text: string): string => text.replaceAll(/(?<=\d),(?=\d)/g, '٬').replaceAll(/(?<=\d)\.(?=\d)/g, '٫').replaceAll(/\d/g, digit => String.fromCharCode(ZERO + Number(digit)));
const latinDigits = (text: string) => text.replaceAll(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));

/** Shows the numbers of one pager in Arabic digits. The framework writes them itself, with no choice of digits. It goes on reading and writing Latin ones. */
export function pagerInArabic(pager: Element): () => void {
  const redraw = () => {
    const texts = document.createTreeWalker(pager, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const { data } = texts.currentNode as Text;
      if (/\d/.test(data)) (texts.currentNode as Text).data = arabicDigits(data);
    }
  };
  /* The framework reads the page that somebody types with parseInt, which knows only Latin digits. */
  const field = pager.querySelector<HTMLInputElement>('.slick-pg-current');
  const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
  if (field) {
    Object.defineProperty(field, 'value', { configurable: true, get: () => latinDigits(own.get!.call(field) as string), set: (value: string) => { own.set!.call(field, arabicDigits(value ?? '')); } });
    /* What stands there already. */
    field.value = String(field.value);
  }
  redraw();
  const watch = new MutationObserver(redraw);
  watch.observe(pager, { childList: true, characterData: true, subtree: true });
  return () => watch.disconnect();
}

/** For a page whose reader has chosen Arabic digits: every pager that stands on it, or the first one that comes. */
export function pagersInArabic(root: ParentNode & Node = document.body): void {
  const start = () => { const all = root.querySelectorAll('.slick-pg'); all.forEach(pagerInArabic); return all.length > 0; };
  if (start()) return;
  const watch = new MutationObserver(() => { if (start()) watch.disconnect(); });
  watch.observe(root, { childList: true, subtree: true });
}
