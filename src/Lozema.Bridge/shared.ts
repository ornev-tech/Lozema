/** Writes an attribute only when it changes, so that an observer does not wake itself. */
export const set = (element: Element, name: string, value: string | number | null) => {
  if (value === null) element.removeAttribute(name);
  else if (element.getAttribute(name) !== String(value)) element.setAttribute(name, String(value));
};

/** Enter and Space for something that only listens to the mouse. */
export function press(e: KeyboardEvent): void {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.stopPropagation();
  e.currentTarget!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey }));
}
