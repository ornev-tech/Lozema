import { press, set } from '../shared.ts';
import type { Calendar, Framework } from './framework.ts';
import { ARABIC, latin } from './numbers.ts';
import { say } from './texts.ts';

const DATES = ':is(.s-DateEditor, .s-DateTimeEditor, .dateQ, .dateTimeQ)';
const ARROWS: Record<string, number> = { ArrowLeft: 39, ArrowRight: 37 };

/** Lets a date be typed or pasted in Arabic digits. */
export function readArabicDates(root: Document): void {
  const field = (e: Event) => (e.target instanceof HTMLInputElement && e.target.matches(DATES) && !e.target.readOnly ? e.target : null);

  const repair = (e: Event) => {
    const input = field(e);
    if (!input || (e as InputEvent).isComposing || !ARABIC.test(input.value)) return;
    const place = input.selectionStart;
    input.value = latin(input.value, '.');
    if (e.type === 'input') input.setSelectionRange(place, place);
  };
  /* `change` before the framework reads the value, for a phone that ends a word without `input`. */
  for (const type of ['input', 'compositionend', 'change']) root.addEventListener(type, repair, true);

  /* The framework writes the separators after a key from 0 to 9. */
  root.addEventListener('keyup', e => {
    if (!ARABIC.test(e.key) || !field(e)) return;
    e.stopPropagation();
    e.target!.dispatchEvent(new KeyboardEvent('keyup', { key: latin(e.key, '.'), bubbles: true }));
  }, true);
}

/** The names of months and days in the language of the page, from the browser. */
function names(language: string, firstDayOfWeek: number) {
  const list = (dates: number[], options: Intl.DateTimeFormatOptions) =>
    dates.map(date => new Intl.DateTimeFormat(language, { calendar: 'gregory', timeZone: 'UTC', ...options }).format(date));
  const months = Array.from({ length: 12 }, (_, i) => Date.UTC(2026, i, 1));
  /* 4 January 2026 is a Sunday. */
  const days = Array.from({ length: 7 }, (_, i) => Date.UTC(2026, 0, 4 + i));
  const arabic = language.startsWith('ar');
  return {
    firstDayOfWeek,
    months: { longhand: list(months, { month: 'long' }), shorthand: list(months, { month: 'short' }) },
    weekdays: { longhand: list(days, { weekday: 'long' }), shorthand: list(days, { weekday: arabic ? 'narrow' : 'short' }) },
    ...(arabic && { amPM: ['ص', 'م'], monthAriaLabel: 'الشهر', yearAriaLabel: 'السنة', hourAriaLabel: 'الساعة', minuteAriaLabel: 'الدقيقة' }),
  };
}

function move(e: KeyboardEvent, { calendarContainer: box, prevMonthNav, nextMonthNav }: Calendar): void {
  const target = e.target as HTMLElement;
  const day = target.closest('.flatpickr-day');
  if (e.key === 'Tab') {
    /* One day stands for all of them. */
    const parts = [...box.querySelectorAll<HTMLElement>('select, input, .flatpickr-am-pm')].filter(part => part.getClientRects().length);
    const time = parts.filter(part => part.closest('.flatpickr-time'));
    const stops = [prevMonthNav, ...parts.filter(part => !time.includes(part)), nextMonthNav, day ?? chosenDay(box), ...time].filter(part => part instanceof HTMLElement && !part.matches('.flatpickr-disabled'));
    const to = stops.at((stops.indexOf(day ?? target) + (e.shiftKey ? -1 : 1)) % stops.length);
    e.preventDefault();
    e.stopImmediatePropagation();
    (to as HTMLElement).focus();
  } else if (target.matches('select, .cur-year') && (target.matches('select') || e.key in ARROWS)) {
    /* The calendar takes the arrows of these two for its days. */
    if (e.key.startsWith('Arrow')) e.stopImmediatePropagation();
  } else if (day && e.isTrusted && e.key in ARROWS && getComputedStyle(box).direction === 'rtl') {
    e.preventDefault();
    e.stopImmediatePropagation();
    const keyCode = ARROWS[e.key]!;
    target.dispatchEvent(new KeyboardEvent('keydown', { key: keyCode === 39 ? 'ArrowRight' : 'ArrowLeft', keyCode, ctrlKey: e.ctrlKey, bubbles: true, cancelable: true }));
  }
}

const chosenDay = (box: HTMLElement) =>
  box.querySelector<HTMLElement>('.flatpickr-day.selected') ?? box.querySelector<HTMLElement>('.flatpickr-day.today:not(.flatpickr-disabled, .prevMonthDay, .nextMonthDay)') ?? box.querySelector<HTMLElement>('.flatpickr-day:not(.flatpickr-disabled, .prevMonthDay, .nextMonthDay)');

function repairCalendar(calendar: Calendar): void {
  const { calendarContainer: box, input } = calendar;
  if (!box) return;
  set(box, 'role', 'dialog');
  for (const [part, word] of [[calendar.prevMonthNav, 'previous'], [calendar.nextMonthNav, 'next']] as const) {
    if (!part) continue;
    set(part, 'role', 'button');
    set(part, 'tabindex', '0');
    set(part, 'aria-label', say(input, word));
    part.addEventListener('keydown', press);
  }
  box.addEventListener('keydown', e => move(e, calendar), true);
  /* The dialog around the field would close too, with everything typed in it. */
  box.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation(); });
  /* The button of the field puts the focus on the calendar as a whole, from where no key leads on. */
  box.addEventListener('focus', () => chosenDay(box)?.focus());
}

/** Gives every calendar that is made from now on the language of the page, names for screen readers and the keyboard. */
export function adaptCalendars({ flatpickr, Culture }: Framework, page: Document, nameOf: (input: HTMLElement) => string): void {
  if (!flatpickr) return;
  const defaults = flatpickr.defaultConfig;
  defaults.locale ??= names(page.documentElement.lang || 'ar', Culture.firstDayOfWeek ?? 0);
  if (getComputedStyle(page.documentElement).direction === 'rtl') defaults.position ??= 'auto right';
  /* The calendar of a phone knows only its own language and cannot be typed in. */
  defaults.disableMobile ??= true;
  defaults.ariaDateFormat ??= 'l j F Y';
  defaults.onReady ??= (_, __, calendar) => repairCalendar(calendar);
  defaults.onOpen ??= (_, __, calendar) => {
    set(calendar.calendarContainer, 'aria-label', say(calendar.input, 'dates', nameOf(calendar.input)));
    /* A value that the form filled in is unknown to the calendar. */
    calendar.setDate(calendar.input.value, false);
  };
  defaults.onDayCreate ??= (_, __, ___, day) => {
    set(day, 'role', 'button');
    set(day, 'aria-pressed', String(day.classList.contains('selected')));
    if (day.classList.contains('flatpickr-disabled')) set(day, 'aria-disabled', 'true');
  };
}
