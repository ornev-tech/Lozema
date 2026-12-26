/** @jsxImportSource react */
import { useAddress } from '@lozema/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const TaskPanel = lazy(() => import('./Page/TaskPanel.tsx'));
const TaskPreview = lazy(() => import('./Page/TaskPreview.tsx'));

const LINK = 'a[href^="?task="]';
const linkAt = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLAnchorElement>(LINK) : null);
const idOf = (link: HTMLAnchorElement) => Number(new URLSearchParams(link.getAttribute('href')!).get('task'));
/* Nothing opens while the pointer only passes over a list, and it may cross the gap to the card. */
const REST_MS = 600;
const LEAVE_MS = 150;

/** A card for the link under the pointer or the keyboard. It goes with Escape, a press, a scroll or when the link is left. */
function Previews() {
  const [link, setLink] = useState<HTMLAnchorElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [later] = useState(() => (next: HTMLAnchorElement | null, wait: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => setLink(next), wait); });
  useEffect(() => {
    const onOver = (event: PointerEvent) => { const next = event.pointerType === 'touch' ? null : linkAt(event); if (next) later(next, REST_MS); };
    const onOut = (event: PointerEvent) => { const left = linkAt(event); if (left && !(event.relatedTarget instanceof Node && left.contains(event.relatedTarget))) later(null, LEAVE_MS); };
    const onFocus = (event: FocusEvent) => { const next = linkAt(event); if (next?.matches(':focus-visible')) later(next, REST_MS); };
    const onBlur = (event: FocusEvent) => { if (linkAt(event)) later(null, 0); };
    const close = () => later(null, 0);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' || event.key === 'Enter') close(); };
    const listeners = [['pointerover', onOver], ['pointerout', onOut], ['focusin', onFocus], ['focusout', onBlur], ['pointerdown', close], ['keydown', onKey], ['scroll', close]] as const;
    for (const [name, listener] of listeners) document.addEventListener(name, listener as EventListener, true);
    return () => { clearTimeout(timer.current); for (const [name, listener] of listeners) document.removeEventListener(name, listener as EventListener, true); };
  }, [later]);
  /* The list may have been drawn anew under the pointer. */
  return link?.isConnected ? <Suspense><TaskPreview key={idOf(link)} id={idOf(link)} link={link} onEnter={() => clearTimeout(timer.current)} onLeave={() => later(null, LEAVE_MS)} /></Suspense> : null;
}

/**
 * Shows the task of the address, `?task=1042`, over the page. Put it once on every page that lists tasks. A plain link `href="?task=1042"`
 * opens it, so a link also works in a new window and can be sent to somebody, and shows a small card before it is opened.
 */
export function OpenTask({ onChanged }: { onChanged: () => void }) {
  const [asked, open] = useAddress('task');
  useEffect(() => {
    const listener = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = linkAt(event);
      if (!link) return;
      event.preventDefault();
      open(String(idOf(link)));
    };
    document.addEventListener('click', listener);
    return () => document.removeEventListener('click', listener);
  });
  const id = Number(asked);
  return <><Previews />{Number.isInteger(id) && id > 0 ? <Suspense><TaskPanel key={id} id={id} onClose={() => open(null)} onChanged={onChanged} /></Suspense> : null}</>;
}
