/** @jsxImportSource react */
import { useRef, type RefObject } from 'react';
import { useTexts } from '../shared/reader';
import { usePopover } from '../shared/usePopover';
import { Calendar, type CalendarProps } from './Calendar';

/** The calendar of a date field, below it. */
export function CalendarPanel({ id, anchor, onClose, ...calendar }: CalendarProps & { id: string; anchor: RefObject<HTMLElement | null>; onClose: (giveBack: boolean) => void }) {
  const texts = useTexts();
  const panel = useRef<HTMLDivElement>(null);
  usePopover({ panel, anchor, onClose: () => onClose(false), onShown: element => element.querySelector<HTMLElement>('.lz-day[tabindex="0"]')?.focus() });
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-interactions -- the page stays usable, and Escape closes only the calendar
    <div role="dialog"
      ref={panel}
      id={id}
      popover="manual"
      aria-label={texts.calendar}
      className="lz-pop lz-pop-pad"
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose(true);
      }}
      onBlur={event => {
        /* A press on the page beside a control has no target; that is handled by the press itself. */
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && !anchor.current?.contains(event.relatedTarget)) onClose(false);
      }}
    >
      <Calendar {...calendar} />
    </div>
  );
}
