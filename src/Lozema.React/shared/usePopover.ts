import { place, type Side } from '@lozema/core';
import { useEffectEvent, useLayoutEffect, type RefObject } from 'react';

/** Why something closed: `leave` after a press outside or when its button left the window, `escape` and `done` when the focus goes back to the button. */
export type CloseReason = 'leave' | 'escape' | 'done';

export interface PopoverOptions {
  panel: RefObject<HTMLElement | null>;
  anchor: RefObject<HTMLElement | null>;
  side?: Side | undefined;
  /** Is this place part of what is open? A submenu belongs to its menu. */
  isInside?: (target: Node) => boolean;
  onClose: (reason: CloseReason) => void;
  /** Runs before `onClose` when the press was outside. */
  onPressOutside?: () => void;
  /** Runs when the panel is shown and in place. */
  onShown?: (panel: HTMLElement) => void;
}

/** Shows a panel in the top layer of the browser for as long as it is rendered, and keeps it beside its button. */
export const usePopover = ({ panel, anchor, side, isInside, onClose, onPressOutside, onShown }: PopoverOptions): void => {
  const inside = useEffectEvent((target: EventTarget | null) => target instanceof Node && (Boolean(panel.current?.contains(target)) || Boolean(isInside?.(target))));
  const close = useEffectEvent(onClose);
  const pressedOutside = useEffectEvent(() => onPressOutside?.());
  const shown = useEffectEvent((element: HTMLElement) => onShown?.(element));

  useLayoutEffect(() => {
    const [element, button] = [panel.current, anchor.current];
    if (!element || !button) return undefined;
    element.showPopover();
    place(element, button, side);
    shown(element);
    const onPress = (event: PointerEvent) => {
      if (inside(event.target) || (event.target instanceof Node && button.contains(event.target))) return;
      pressedOutside();
      close('leave');
    };
    const onScroll = (event: Event) => {
      if (inside(event.target)) return;
      const { top, bottom } = button.getBoundingClientRect();
      if (bottom < 0 || top > window.innerHeight) close('leave');
      else place(element, button, side);
    };
    /* A phone changes the window when its keyboard opens. A list or a calendar that is in use stays. */
    const isInUse = () => element.matches('[role="dialog"]') || (button.contains(document.activeElement) && button.querySelector('[role="combobox"]') !== null);
    const onResize = () => (isInUse() ? place(element, button, side) : close('leave'));
    document.addEventListener('pointerdown', onPress, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      element.hidePopover();
    };
  }, [panel, anchor, side]);
};
