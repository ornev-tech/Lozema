/* The part of the framework that the form adapter uses. Only public members, so that a new version does not break it. */
export interface Calendar {
  calendarContainer: HTMLElement;
  input: HTMLInputElement;
  prevMonthNav?: HTMLElement;
  nextMonthNav?: HTMLElement;
  setDate(date: string, triggerChange: boolean): void;
}
type Hook<T extends unknown[] = []> = (dates: Date[], value: string, calendar: Calendar, ...more: T) => void;
export interface CalendarDefaults {
  locale?: object | string;
  position?: string;
  disableMobile?: boolean;
  ariaDateFormat?: string;
  onReady?: Hook;
  onOpen?: Hook;
  onDayCreate?: Hook<[day: HTMLElement]>;
}
export interface Framework {
  /** The calendar of the date editors, when the page has loaded it. */
  flatpickr?: { defaultConfig: CalendarDefaults };
  Validator: { defaults: { errorElement?: string } };
  Culture: { decimalSeparator: string; firstDayOfWeek?: number };
  tryGetWidget?(element: Element): { options?: { allowNegatives?: boolean; minValue?: unknown } } | null | undefined;
}
