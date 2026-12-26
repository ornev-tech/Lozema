/** @jsxImportSource react */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../overlays/Dialog';
import { useTexts } from '../shared/reader';

/* A link that opens in this tab and leads to another page. */
const leavingLink = (event: MouseEvent) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!link?.href || link.hasAttribute('download') || (link.target && link.target !== '_self')) return null;
  const [to, here] = [new URL(link.href), new URL(window.location.href)];
  return /^https?:$/.test(to.protocol) && to.origin + to.pathname + to.search !== here.origin + here.pathname + here.search ? link : null;
};

/**
 * Asks once before unsaved work is lost: on a link, on the back arrow of the frame, and when the tab is closed or
 * reloaded, where the browser asks in its own words. Returns the question; put it anywhere in the page.
 */
export const useLeaveGuard = (isDirty: boolean): ReactNode => {
  const texts = useTexts();
  const isLeaving = useRef(false);
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);
  useEffect(() => {
    if (!isDirty) return undefined;
    isLeaving.current = false;
    const ending = new AbortController();
    const { signal } = ending;
    window.addEventListener('beforeunload', event => {
      if (!isLeaving.current) event.preventDefault();
    }, { signal });
    document.addEventListener('lozema:leave', event => {
      if (isLeaving.current) return;
      event.preventDefault();
      setLeave({ go: (event as CustomEvent<() => void>).detail });
    }, { signal });
    /* Before a router of the page sees it. Afterwards the link is pressed again, so the router still does its part. */
    document.addEventListener('click', event => {
      const link = isLeaving.current ? null : leavingLink(event);
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      setLeave({ go: () => link.click() });
    }, { signal, capture: true });
    /* The page came back from the memory of the browser. */
    window.addEventListener('pageshow', () => {
      isLeaving.current = false;
    }, { signal });
    return () => ending.abort();
  }, [isDirty]);
  return (
    <ConfirmDialog
      open={leave !== null}
      title={texts.leaveTitle}
      confirmText={texts.leave}
      cancelText={texts.stay}
      danger
      onCancel={() => setLeave(null)}
      onConfirm={() => {
        isLeaving.current = true;
        setLeave(null);
        leave?.go();
      }}
    >
      {texts.leaveText}
    </ConfirmDialog>
  );
};
