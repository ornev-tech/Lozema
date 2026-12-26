import { arrowStep, isRtl } from '@lozema/core';
import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';

const isStop = (element: HTMLElement) => !element.matches(':disabled') && !element.closest('[popover]') && element.checkVisibility({ visibilityProperty: true });
const stopsOf = (container: HTMLElement | null) => [...(container?.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea') ?? [])].filter(isStop);
/* Keys that belong to the field itself. */
const usesArrows = (element: HTMLElement) => element.matches('textarea, select, input:not([type="checkbox"], [type="button"])');

/** A row of controls that the Tab key enters once. Arrow keys, Home and End move inside it. */
export const useRoving = (container: RefObject<HTMLElement | null>) => {
  const last = useRef<HTMLElement>(null);
  const update = () => {
    const stops = stopsOf(container.current);
    if (!last.current || !stops.includes(last.current)) last.current = stops[0] ?? null;
    for (const stop of stops) stop.tabIndex = stop === last.current ? 0 : -1;
  };
  /* After every change, because items come, go and are turned off. Before the page is painted, so that the Tab key never finds several stops. */
  useLayoutEffect(update);
  return {
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (!stopsOf(container.current).includes(event.target)) return;
      last.current = event.target;
      update();
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const target = event.target as HTMLElement;
      if (event.defaultPrevented || !container.current || target.closest('[popover]') || usesArrows(target)) return;
      const stops = stopsOf(container.current);
      const step = arrowStep(event.key, isRtl(container.current) ? 'rtl' : 'ltr');
      const to = event.key === 'Home' ? 0 : event.key === 'End' ? stops.length - 1 : step ? stops.indexOf(target) + step : null;
      if (to === null || !stops.length) return;
      event.preventDefault();
      stops[(to + stops.length) % stops.length]?.focus();
    },
  };
};
