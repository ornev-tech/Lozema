import { gridOf, isArabic, viewOf, type List } from './framework.ts';

/* The parts of the framework that this file uses. */
interface Call { errorMode?: string; onError?: (response: { Error?: { Message?: string } } | null) => boolean | void }
interface AskingView {
  onAjaxCall: ((view: unknown, call: Call) => boolean | void) | null;
  readonly onDataLoaded: { subscribe(handler: () => void): void };
  getPagingInfo(): { totalCount?: number | null; loading?: unknown };
}
const words = {
  ar: { failed: 'تعذّر تحميل القائمة', again: 'إعادة المحاولة', unknown: 'لم يصل رد من الخادم.' },
  en: { failed: 'The list could not be loaded', again: 'Try again', unknown: 'The server did not answer.' },
};

/** Says above the rows that they could not be loaded, why, and offers to ask again. The rows that are there already stay. It takes the place of the passing notice of the framework, and leaves when an answer comes. */
export function tellProblem(list: List): void {
  const [grid, view] = [gridOf(list), viewOf(list)];
  const container = grid.getContainerNode();
  const w = words[isArabic(list.domNode) ? 'ar' : 'en'];
  const box = document.createElement('div');
  box.className = 'lz-callout lz-callout-danger lz-grid-problem';
  box.setAttribute('role', 'alert');
  box.hidden = true;
  const [title, reason, again] = [document.createElement('strong'), document.createElement('div'), document.createElement('button')];
  title.textContent = w.failed;
  Object.assign(again, { type: 'button', className: 'lz-btn lz-btn-sm', textContent: w.again });
  const text = document.createElement('div');
  text.append(title, reason, again);
  box.append(text);
  container.before(box);
  again.addEventListener('click', () => { view.populate(); });
  const show = (message: string | null) => {
    const had = box.contains(document.activeElement);
    reason.textContent = message;
    box.hidden = message === null;
    /* The button goes away with the message. */
    if (had && box.hidden) container.querySelector<HTMLElement>('.slick-cell[tabindex="0"], .slick-column-name[tabindex="0"]')?.focus();
  };
  const asking = list.view as AskingView;
  const usual = asking.onAjaxCall;
  let isFailed = false;
  let hasAsked = false;
  asking.onAjaxCall = (from, call) => {
    isFailed = false;
    hasAsked = true;
    call.onError = response => {
      isFailed = true;
      show(response?.Error?.Message ?? w.unknown);
      return true;
    };
    return usual?.(from, call);
  };
  /* The first request can fail before anybody listens here, or was on its way already. Then the list asks again. */
  const askAgain = () => {
    const { loading, totalCount } = asking.getPagingInfo();
    if (hasAsked || loading || totalCount != null) return;
    hasAsked = true;
    view.populate();
  };
  /* It comes after an error too. */
  asking.onDataLoaded.subscribe(() => {
    if (!isFailed) show(null);
    queueMicrotask(askAgain);
  });
  askAgain();
}
