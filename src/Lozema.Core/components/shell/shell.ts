import type { SearchOptions } from '../search/search';
import { isThemeId, defaultTheme, shownTheme, type ThemeChoice } from '../../themes/themes';
import { defaultLanguage, isLanguage } from '../../base/direction';
import { startLogo } from '../../logo/logo';
import { formatNumber } from '../../text/format';
import { matches } from '../../text/search';
import { place } from '../actions/place';
import { isModalOpen, openModal } from '../overlays/modals';

/* Makes the frame of a page work from plain HTML. shell.md shows the markup. The words are all in the page. */

export type SideChoice = 'open' | 'closed';
const YEAR_S = 31_536_000;
/* Cookies, because the server then draws the page as the person left it, and nothing jumps. They hold no personal data. */
const save = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=${YEAR_S}; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
};
const saved = (name: string) => document.cookie.split('; ').find(c => c.startsWith(`${name}=`))?.slice(name.length + 1);
const tell = (name: string, detail: unknown) => document.dispatchEvent(new CustomEvent(name, { detail }));

const THEME = 'lozema-theme';
/** What the person chose on this device: `haly`, or `haly.contrast`, or `haly.device`. */
export const savedTheme = (): ThemeChoice => {
  const [theme, mode] = (saved(THEME) ?? '').split('.');
  return { theme: isThemeId(theme) ? theme : defaultTheme, contrast: mode === 'contrast', device: mode === 'device' };
};
const deviceIsDark = () => matchMedia('(prefers-color-scheme: dark)');
const showTheme = (choice: ThemeChoice) => {
  document.documentElement.dataset['lzTheme'] = shownTheme(choice, deviceIsDark().matches);
  for (const button of document.querySelectorAll<HTMLElement>('[data-lz-choose-theme]')) {
    const value = button.dataset['lzChooseTheme'];
    button.setAttribute('aria-pressed', String(choice.contrast ? value === 'contrast' : choice.device ? value === 'device' : value === choice.theme));
  }
};
/** Shows a theme, keeps it on this device and tells the page with the event `lozema:theme`, so that it can be stored with the account. */
export const chooseTheme = (choice: ThemeChoice): void => {
  save(THEME, choice.theme + (choice.contrast ? '.contrast' : choice.device ? '.device' : ''));
  showTheme(choice);
  tell('lozema:theme', choice);
};

interface Entry { url: string | null }
interface Navigation { entries: () => Entry[]; currentEntry: { index: number } | null }
const isSkipped = (url: string, skip: string) => skip.split(' ').some(path => path && new URL(url).pathname === new URL(path, location.href).pathname);
/* The browser lists the pages of this application only, so the way back never leaves it. Older browsers name the page before this one. */
const pageBefore = (skip: string): boolean => {
  const { navigation } = window as unknown as { navigation?: Navigation };
  const before = navigation ? (navigation.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url ?? '') : history.length > 1 ? document.referrer : '';
  return before.startsWith(`${location.origin}/`) && !isSkipped(before, skip);
};
/**
 * Goes to the page before this one in the application, or to `home`. A page with unsaved changes can stop it:
 * it listens for `lozema:leave` on the document and calls `preventDefault`. `detail()` goes after all.
 */
export const goBack = (home = '/', skip = ''): void => {
  const leave = () => {
    if (pageBefore(skip)) history.back();
    else location.assign(home);
  };
  if (document.dispatchEvent(new CustomEvent('lozema:leave', { cancelable: true, detail: leave }))) leave();
};

const WIDE = '(min-width: 1200px)';
const closest = (event: Event, selector: string) => (event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null);

const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** Shows how many notices are unread, in the header and in the names of its buttons. */
export const showUnread = (count: number): void => {
  const { lang } = document.documentElement;
  for (const number of document.querySelectorAll<HTMLElement>('[data-lz-unread]')) {
    number.dataset['lzUnread'] = String(count);
    number.textContent = formatNumber(count, { language: isLanguage(lang) ? lang : defaultLanguage });
  }
  for (const part of document.querySelectorAll<HTMLElement>('[data-lz-when-unread]')) part.hidden = count === 0;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-lz-read-all]')) button.disabled = count === 0;
};
const FRESH = 'lz-notice-new';

/** Starts the frame: side menu, drawer, back arrow, lists of the header, theme choice and the names beside icons. Returns a function that ends it. `search` adds to what the quick search finds. */
export const startShell = (options: { search?: SearchOptions } = {}): (() => void) => {
  const ending = new AbortController();
  const { signal } = ending;
  const app = document.body;
  const side = document.querySelector<HTMLElement>('.lz-shell > .lz-side');
  const wide = matchMedia(WIDE);
  const isClosed = () => app.dataset['lzSide'] === 'closed';
  /* A page that is a section by itself, such as a dashboard, keeps the full width: the server writes `none`, and the pages of a section open above it. */
  const staysBeside = () => wide.matches && app.dataset['lzSide'] !== 'none';

  /* ---------- side menu and drawer ---------- */
  const buttons = () => document.querySelectorAll<HTMLElement>('[data-lz-toggle-side]');
  let closeDrawer: (() => void) | null = null;
  /* The sections of the application: one icon for each, and beside the icons the pages of one of them. */
  const areaButtons = () => [...(side?.querySelectorAll<HTMLElement>('[data-lz-area]') ?? [])];
  const areaOf = (button: HTMLElement | undefined) => document.getElementById(button?.getAttribute('aria-controls') ?? '');
  const ownArea = () => areaButtons().find(button => button.hasAttribute('aria-current')) ?? areaButtons()[0];
  let shownArea = areaButtons().find(button => areaOf(button)?.hidden === false) ?? ownArea();
  const showState = () => {
    const isOpen = closeDrawer !== null || (staysBeside() && !isClosed());
    for (const button of buttons()) button.setAttribute('aria-expanded', String(isOpen));
    for (const button of areaButtons()) button.setAttribute('aria-expanded', String(isOpen && button === shownArea));
  };
  const findPages = (area: Element | null | undefined) => {
    const query = area?.querySelector<HTMLInputElement>('[data-lz-find-page]')?.value ?? '';
    const pages = [...(area?.querySelectorAll<HTMLElement>('a') ?? [])];
    for (const page of pages) page.hidden = !matches(query, page.textContent, page.dataset['lzOther'], page.dataset['lzWords']);
    /* A heading without pages says nothing. */
    for (const title of area?.querySelectorAll<HTMLElement>('h3') ?? []) title.hidden = query.trim() !== '';
    const none = area?.querySelector<HTMLElement>('[data-lz-no-page]');
    if (none) none.textContent = pages.some(page => !page.hidden) ? '' : none.dataset['lzNoPage'] ?? '';
  };
  const showArea = (chosen: HTMLElement | undefined) => {
    const before = areaOf(shownArea);
    const next = areaOf(chosen);
    if (before !== next) {
      const field = before?.querySelector<HTMLInputElement>('[data-lz-find-page]');
      if (field) field.value = '';
      findPages(before);
    }
    shownArea = chosen;
    for (const button of areaButtons()) {
      const area = areaOf(button);
      if (area) area.hidden = area !== next;
    }
    showState();
  };
  const openDrawer = (from: HTMLElement) => {
    if (!side || closeDrawer) return;
    const drawer = document.createElement('dialog');
    drawer.className = 'lz-dialog lz-drawer lz-arrive';
    drawer.setAttribute('aria-label', (from.getAttribute('aria-label') ?? from.textContent).trim());
    /* The same menu moves in and out again. A copy would double its ids and forget what is open. */
    const { parentElement: home } = side;
    drawer.append(side);
    document.body.append(drawer);
    const giveBack = openModal(drawer, from);
    const inside = ['.lz-nav [aria-current]', '[aria-current]', 'a'].flatMap(one => [...side.querySelectorAll<HTMLElement>(one)]);
    (side.contains(from) ? from : inside.find(one => one.checkVisibility()))?.focus();
    closeDrawer = () => {
      closeDrawer = null;
      home?.prepend(side);
      giveBack();
      drawer.remove();
      showArea(ownArea());
    };
    showState();
    drawer.addEventListener('cancel', event => {
      event.preventDefault();
      closeDrawer?.();
    });
    drawer.addEventListener('close', () => closeDrawer?.());
    /* The dialog is as large as its menu, so a press on the dialog itself is a press beside it. */
    drawer.addEventListener('click', event => {
      if (event.target === drawer || closest(event, 'a, [data-lz-close]')) closeDrawer?.();
    });
  };
  const setSide = (next: SideChoice) => {
    app.dataset['lzSide'] = next;
    save('lozema-side', next);
    showState();
    tell('lozema:side', next);
  };
  const toggleSide = (button: HTMLElement) => {
    if (closeDrawer) closeDrawer();
    else if (staysBeside()) setSide(isClosed() ? 'open' : 'closed');
    else openDrawer(button);
  };
  const pressArea = (button: HTMLElement) => {
    const isShown = button.getAttribute('aria-expanded') === 'true';
    showArea(button);
    if (closeDrawer) return;
    if (!staysBeside()) openDrawer(button);
    else if (isShown || isClosed()) setSide(isShown ? 'closed' : 'open');
  };
  side?.addEventListener('input', event => findPages(closest(event, '.lz-area')), { signal });
  side?.addEventListener('keydown', event => {
    const field = event.target;
    if (event.key !== 'Escape' || !(field instanceof HTMLInputElement) || !field.value) return;
    /* The first press empties the field, the next one closes the drawer. */
    event.preventDefault();
    field.value = '';
    findPages(field.closest('.lz-area'));
  }, { signal });
  wide.addEventListener('change', () => {
    if (wide.matches) closeDrawer?.();
    showState();
  }, { signal });

  /* From the app menu lists and names open beside it. On a narrow screen its logo and the person stand in the header, where they open below. */
  const narrow = matchMedia('(max-width: 991px)');
  const whereFrom = (button: HTMLElement) => (button.closest('.lz-side') && !(narrow.matches && button.closest('.lz-shell')) ? 'inline-end' : 'block-end');

  /* ---------- lists of the header and of the person ---------- */
  const listOf = (button: HTMLElement | null) => document.getElementById(button?.getAttribute('popovertarget') ?? '');
  const placeList = (button: HTMLElement) => {
    const list = listOf(button);
    if (!list?.matches(':popover-open')) return;
    place(list, button, whereFrom(button));
  };
  const placeLists = () => {
    for (const button of document.querySelectorAll<HTMLElement>('[popovertarget]')) placeList(button);
  };
  /* The browser closes a list for a press beside it, but not for Tab. It would stay over the button that has the focus now. */
  document.addEventListener('focusin', ({ target }) => {
    for (const list of document.querySelectorAll<HTMLElement>('.lz-list-pop:popover-open')) {
      const opener = document.querySelector(`[popovertarget="${list.id}"]`);
      if (target instanceof Node && !list.contains(target) && !opener?.contains(target)) list.hidePopover();
    }
  }, { signal });
  /* A list at the foot of the window grows upwards, when its entries or its font arrive after it has opened. */
  const sizes = new ResizeObserver(placeLists);
  signal.addEventListener('abort', () => sizes.disconnect());
  document.addEventListener('toggle', event => {
    placeLists();
    if (event.target instanceof Element && event.target.matches('.lz-list-pop')) sizes[event.target.matches(':popover-open') ? 'observe' : 'unobserve'](event.target);
  }, { signal, capture: true });
  window.addEventListener('scroll', placeLists, { signal, capture: true, passive: true });
  window.addEventListener('resize', placeLists, { signal });
  /* Firefox tells of the new size first and of the narrow screen after it. */
  narrow.addEventListener('change', placeLists, { signal });
  /* The header moves a little when its font arrives, and an open list moves with it. */
  document.fonts.addEventListener('loadingdone', placeLists, { signal });

  /* ---------- back ---------- */
  const back = document.querySelector<HTMLButtonElement>('[data-lz-back]');
  const [home = '/', skip = ''] = [back?.dataset['lzBack'] || '/', back?.dataset['lzBackSkip']];
  const showBack = () => {
    if (back) back.disabled = !pageBefore(skip) && location.pathname === new URL(home, location.href).pathname;
  };
  /* A page that comes back from the memory of the browser is not started again. */
  window.addEventListener('pageshow', showBack, { signal });
  window.addEventListener('popstate', showBack, { signal });

  /* ---------- quick search ---------- */
  const finder = document.querySelector<HTMLButtonElement>('[data-lz-search]');
  const openSearch = async () => {
    if (!finder || isModalOpen()) return;
    const search = await import('../search/search');
    if (!isModalOpen()) search.openSearch({ url: finder.dataset['lzSearch'] || undefined, ...options.search });
  };
  const key = finder?.querySelector('kbd');
  if (key && isApple()) key.textContent = '⌘ K';
  document.addEventListener('keydown', event => {
    /* By its place on the keyboard: with Arabic letters the same key types ن. On a Mac, Control with K belongs to the text. */
    if (!finder || event.code !== 'KeyK' || !(isApple() ? event.metaKey : event.ctrlKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    void openSearch();
  }, { signal });

  /* ---------- notices ---------- */
  const unread = () => Number(document.querySelector<HTMLElement>('[data-lz-unread]')?.dataset['lzUnread'] ?? 0);
  const readNotices = (event: Event) => {
    const one = closest(event, '[data-lz-notice]');
    if (one?.classList.contains(FRESH)) {
      one.classList.remove(FRESH);
      showUnread(Math.max(0, unread() - 1));
      tell('lozema:notice', one.dataset['lzNotice']);
    }
    const all = closest(event, '[data-lz-read-all]');
    if (!all) return;
    /* The button turns off, so the focus goes to the list first. */
    all.closest<HTMLElement>('.lz-list-pop')?.focus();
    for (const notice of document.querySelectorAll(`.${FRESH}`)) notice.classList.remove(FRESH);
    showUnread(0);
    tell('lozema:notices', null);
  };

  document.addEventListener('click', event => {
    if (closest(event, '[data-lz-search]')) void openSearch();
    readNotices(event);
    const toggle = closest(event, '[data-lz-toggle-side]');
    if (toggle) toggleSide(toggle);
    const area = closest(event, '[data-lz-area]');
    if (area) pressArea(area);
    if (closest(event, '[data-lz-back]')) goBack(home, skip);
    const value = closest(event, '[data-lz-choose-theme]')?.dataset['lzChooseTheme'];
    const { theme } = savedTheme();
    if (value === 'contrast' || value === 'device') chooseTheme({ theme, [value]: true });
    else if (isThemeId(value)) chooseTheme({ theme: value });
    /* Before the list is painted, or it would show for a moment in the corner. */
    const opener = closest(event, '[popovertarget]');
    if (opener) requestAnimationFrame(() => placeList(opener));
  }, { signal });
  document.addEventListener('keydown', event => {
    /* Down and Up walk through an open list. Tab works too. */
    const opener = closest(event, '[popovertarget]');
    const list = closest(event, '.lz-list-pop') ?? (event.key === 'ArrowDown' && listOf(opener)?.matches(':popover-open') ? listOf(opener) : null);
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!list || !step) return;
    const items = [...list.querySelectorAll<HTMLElement>('.lz-item')].filter(item => item.checkVisibility());
    const at = items.indexOf(document.activeElement as HTMLElement);
    event.preventDefault();
    items.at(at < 0 ? 0 : (at + step) % items.length)?.focus();
  }, { signal });

  /* ---------- the name beside an icon ---------- */
  const tip = document.createElement('div');
  tip.className = 'lz-pop lz-tip';
  tip.popover = 'manual';
  /* The name of the icon says the same. */
  tip.ariaHidden = 'true';
  document.body.append(tip);
  let hiding = 0;
  let showing = 0;
  const hideTip = () => {
    clearTimeout(hiding);
    cancelAnimationFrame(showing);
    if (tip.matches(':popover-open')) tip.hidePopover();
  };
  const showTip = (event: Event) => {
    const icon = closest(event, '[data-lz-name], .lz-side .lz-nav a');
    if (icon && (event.type !== 'focusin' || icon.matches(':focus-visible'))) {
      const words = icon.querySelector<HTMLElement>(':scope > :is(.lz-sr, span)');
      /* An open menu shows its names already. */
      if (icon.matches('.lz-nav a') && (words?.offsetWidth ?? 0) > 1) return;
      hideTip();
      /* A list that closes gives the focus back while it is still closing, and the browser refuses to open anything until it is done. */
      showing = requestAnimationFrame(() => {
        if (!icon.checkVisibility() || listOf(icon)?.matches(':popover-open')) return;
        tip.textContent = icon.getAttribute('aria-label') ?? words?.textContent ?? '';
        (icon.closest('dialog') ?? document.body).append(tip);
        tip.showPopover();
        place(tip, icon, whereFrom(icon));
      });
    } else if (closest(event, '.lz-tip')) clearTimeout(hiding);
    /* The pointer may cross the gap to the text. The keyboard goes on to the next control, which the text must not cover. */
    else if (event.type === 'focusin') hideTip();
    else if (tip.matches(':popover-open')) {
      clearTimeout(hiding);
      hiding = window.setTimeout(hideTip, 150);
    }
  };
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'mouse') showTip(event);
  }, { signal });
  document.addEventListener('focusin', showTip, { signal });
  document.addEventListener('click', hideTip, { signal });
  /* In a narrower window the icon moves or is gone, and its name would cover something else. */
  window.addEventListener('resize', hideTip, { signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideTip();
  }, { signal });

  const dark = deviceIsDark();
  dark.addEventListener('change', () => showTheme(savedTheme()), { signal });
  if (saved(THEME)) showTheme(savedTheme());
  showState();
  showBack();
  const logo = document.querySelector('.lz-side .lz-logo');
  const stopLogo = logo ? startLogo(logo) : undefined;
  return () => {
    ending.abort();
    closeDrawer?.();
    stopLogo?.();
    hideTip();
    tip.remove();
  };
};
