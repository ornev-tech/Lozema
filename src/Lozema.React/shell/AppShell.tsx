/** @jsxImportSource react */
import { formatAgo, formatNumber, startShell, themes, type IconName, type Language, type SideChoice, type ThemeChoice } from '@lozema/core';
import type { SearchOptions } from '@lozema/core/search';
import { Badge, Icon, useDateSettings, useReader } from '../index';
import { use, useEffect, useRef, type ReactNode } from 'react';
import { LookContext, lookOf, type Look } from './ThemeProvider';
import { useWords } from './words';

/** A page in the side menu. */
export interface ShellPage {
  id: string;
  name: string;
  icon: IconName;
  href: string;
  /** Its name in the other language, which the search finds too. */
  other?: string | undefined;
  /** More words that people use for it, with a space between them. */
  words?: string | undefined;
  /** Such as the orders that wait. */
  count?: number | undefined;
}
/** Pages that belong together, behind one icon. Without a `title` it is a single page, such as the dashboard. */
export interface ShellSection {
  id: string;
  title?: string | undefined;
  icon: IconName;
  pages: readonly ShellPage[];
  /** At the foot of the icons, for the settings. */
  foot?: boolean | undefined;
}
export interface ShellNotice {
  id: string;
  text: string;
  /** When it came, as an ISO moment. */
  time: string;
  icon: IconName;
  href: string;
  unread?: boolean | undefined;
}
export interface ShellPerson {
  name: string;
  /** One or two letters for the round sign. */
  short: string;
  /** Links and buttons with the class `lz-item`, such as signing out. */
  menu: ReactNode;
}

export interface AppShellProps {
  /** Only what this person may open. The menu protects nothing: the server checks every page. */
  menu: readonly ShellSection[];
  /** The id of the open page. */
  current?: string | undefined;
  /** Where the logo leads, and the back arrow when there is no page before. */
  home?: string | undefined;
  /** The name of the application, for a screen reader. */
  name?: string | undefined;
  /** Your own logo in place of the one of Lozema. */
  logo?: ReactNode;
  /** The side menu on a wide screen. Without it, what the person left it as. */
  side?: SideChoice | undefined;
  /** `false` puts all pages in one list, for a small application. */
  sections?: boolean | undefined;
  /** The quick search with Ctrl K. `true` finds pages and commands, the options add records. */
  search?: boolean | SearchOptions | undefined;
  /** `false` leaves out the choice of a theme. */
  looks?: boolean | undefined;
  /** The latest notices. Without a list there is no bell. */
  notices?: readonly ShellNotice[] | undefined;
  /** How many are unread in all, when the list holds only the latest. */
  unread?: number | undefined;
  /** The page with all notices. */
  allNotices?: string | undefined;
  person?: ShellPerson | undefined;
  /** More buttons in the header, before those of the frame. */
  tools?: ReactNode;
  /** The person chose a language. Without this there is no choice of one. */
  onLanguage?: ((language: Language) => void) | undefined;
  /** The person chose a theme. It is kept on this device already. */
  onLook?: ((look: Look) => void) | undefined;
  onSide?: ((side: SideChoice) => void) | undefined;
  /** An unread notice was opened. */
  onNotice?: ((id: string) => void) | undefined;
  onReadAll?: (() => void) | undefined;
  /** For a router: a link to a page of this application was pressed, in the frame or in the content. `event.preventDefault()` keeps the browser from loading it. */
  onNavigate?: ((href: string, event: MouseEvent) => void) | undefined;
  children: ReactNode;
}

const button = 'lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn';
const savedSide = () => (/(?:^|; )lozema-side=closed/.test(document.cookie) ? 'closed' : 'open');

/** The address of a link that a router can open: a plain press, in this window, to another page of this application. */
const pageOf = (event: MouseEvent): string | null => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
  if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null;
  if ((link.target && link.target !== '_self') || link.hasAttribute('download') || link.origin !== location.origin) return null;
  const { pathname, search, hash } = link;
  return hash && pathname === location.pathname && search === location.search ? null : pathname + search + hash;
};

type Heard = Pick<AppShellProps, 'onLook' | 'onSide' | 'onNotice' | 'onReadAll' | 'onNavigate'> & { search: SearchOptions };

/** Starts the frame, and starts it again for another page, so that the menu shows the section of that page. */
const useFrame = (state: SideChoice | 'none' | undefined, place: string, look: Look | undefined, heard: Heard) => {
  const latest = useRef(heard);
  useEffect(() => { latest.current = heard; });
  const isStarted = useRef(false);
  useEffect(() => {
    const { body } = document;
    body.classList.add('lz-app');
    const ending = new AbortController();
    const hear = <Detail,>(name: string, run: (detail: Detail) => void) => document.addEventListener(name, event => run((event as CustomEvent<Detail>).detail), { signal: ending.signal });
    hear<ThemeChoice>('lozema:theme', choice => latest.current.onLook?.(lookOf(choice)));
    hear<SideChoice>('lozema:side', next => latest.current.onSide?.(next));
    hear<string>('lozema:notice', id => latest.current.onNotice?.(id));
    hear('lozema:notices', () => latest.current.onReadAll?.());
    return () => {
      ending.abort();
      isStarted.current = false;
      body.classList.remove('lz-app');
      delete body.dataset['lzSide'];
    };
  }, []);
  useEffect(() => {
    document.body.dataset['lzSide'] = state ?? savedSide();
    /* The person may have opened another section. The one of the open page shows again. */
    for (const area of document.querySelectorAll<HTMLElement>('.lz-area')) area.hidden = !area.hasAttribute('data-own');
    const { documentElement: root } = document;
    const { lzTheme: before } = root.dataset;
    /* The options are read when the search opens, so they are always the latest. */
    const search: SearchOptions = {
      get url() { return latest.current.search.url; },
      get find() { return latest.current.search.find; },
      get suggest() { return latest.current.search.suggest; },
      get recent() { return latest.current.search.recent; },
    };
    const stop = startShell({ search });
    /* The start shows what is kept on this device. What the application asks for comes first, and what the page shows already stays. */
    if ((look || isStarted.current) && before) root.dataset['lzTheme'] = before;
    isStarted.current = true;
    /* After the listeners of the frame. The next page starts the frame again, and a notice that was pressed must be read before that. */
    const navigate = (event: MouseEvent) => {
      const page = latest.current.onNavigate && pageOf(event);
      if (page) latest.current.onNavigate?.(page, event);
    };
    document.addEventListener('click', navigate);
    return () => {
      document.removeEventListener('click', navigate);
      stop();
    };
    /* oxlint-disable-next-line react/exhaustive-effect-dependencies -- another page has other sections, which the frame reads from the page */
  }, [state, place, look]);
  /* Marks the look that the application asks for in the list. */
  useEffect(() => {
    if (look) for (const one of document.querySelectorAll<HTMLElement>('[data-lz-choose-theme]')) one.setAttribute('aria-pressed', String(one.dataset['lzChooseTheme'] === look));
    /* oxlint-disable-next-line react/exhaustive-effect-dependencies -- after each start of the frame, which marks what is kept on this device */
  }, [state, place, look]);
};

/** Header, side menu, drawer and the place of the content, around every page of an application. Use it once, around everything. */
export function AppShell({ menu, current, home = '/', name = 'Lozema', logo, side, sections = true, search = true, looks = true, notices, unread, allNotices, person, tools, onLanguage, children, ...heard }: AppShellProps) {
  const words = useWords();
  const reader = useReader();
  const { language } = reader;
  const allowed = menu.filter(({ pages }) => pages.length > 0);
  const withPanel = allowed.filter(({ title }) => title);
  const isHere = ({ pages }: ShellSection) => pages.some(({ id }) => id === current);
  const shown = withPanel.find(isHere) ?? withPanel[0];
  useFrame(sections && !withPanel.some(isHere) ? 'none' : side, `${sections} ${current} ${allowed.map(({ id }) => id).join(' ')}`, use(LookContext), { ...heard, search: typeof search === 'object' ? search : {} });

  const languages = onLanguage ? (['ar', 'en'] as const).map(one => {
    const own = one === 'ar' ? 'العربية' : 'English';
    return <button key={one} type="button" className="lz-item" lang={one} dir={one === 'ar' ? 'rtl' : 'ltr'} aria-pressed={one === language} data-lz-command={`${words.language}: ${own}`} onClick={() => onLanguage(one)}>{own}</button>;
  }) : null;
  const choices = looks ? [...themes.map(theme => [theme.id, theme.name[language]] as const), ['device', words.device] as const, ['contrast', words.contrast] as const].map(([id, text]) => (
    <button key={id} type="button" className="lz-item" data-lz-choose-theme={id} data-lz-command={`${words.theme}: ${text}`}>{text}</button>
  )) : null;
  const list = (id: string, label: string, sign: ReactNode, items: ReactNode, className?: string) => (
    <div className={className}>
      <button type="button" className={button} popoverTarget={`shell-${id}`} data-lz-name=""><span className="lz-sr">{label}</span>{sign}</button>
      <div className="lz-pop lz-list-pop" id={`shell-${id}`} popover="auto">{items}</div>
    </div>
  );
  const link = ({ id, icon, name: own, href, other, words: more, count }: ShellPage) => (
    <a key={id} href={href} data-lz-other={other} data-lz-words={more} aria-current={id === current ? 'page' : undefined}>
      <Icon name={icon} /><span>{own}</span>{count ? <Badge><bdi className="lz-num">{formatNumber(count, reader)}</bdi></Badge> : null}
    </a>
  );
  const opener = (section: ShellSection) => {
    const [page] = section.pages;
    const label = <span className="lz-sr">{section.title ?? page!.name}</span>;
    return section.title ? (
      <button key={section.id} type="button" className={button} data-lz-area="" aria-controls={`shell-area-${section.id}`} aria-expanded="false" aria-current={isHere(section) || undefined} data-lz-name="">{label}<Icon name={section.icon} /></button>
    ) : (
      <a key={section.id} className={button} href={page!.href} data-lz-other={page!.other} data-lz-words={page!.words} aria-current={isHere(section) ? 'page' : undefined} data-lz-name="">{label}<Icon name={section.icon} /></a>
    );
  };
  const open = allowed.flatMap(({ pages }) => pages).find(({ id }) => id === current);
  const hasAccount = Boolean(person || languages || choices);
  const mark = <a className={logo ? 'lz-logo-own' : 'lz-logo lz-logo-header'} href={home} aria-label={name}>{logo}</a>;
  const arrows = <button type="button" className={button} data-lz-toggle-side="" aria-expanded="true" aria-label={words.side} data-lz-name=""><Icon name="back" /><Icon name="back" /></button>;
  const own = notices || hasAccount ? (
    <div className="lz-side-own">
      {notices ? <Notices notices={notices} unread={unread ?? notices.filter(one => one.unread).length} all={allNotices} /> : null}
      {hasAccount ? list('account', person ? `${words.account} ${person.name}` : words.menu, <span className="lz-avatar" aria-hidden="true">{person?.short ?? <Icon name="gear" />}</span>, (
        <>
          {languages || choices ? <div className="lz-phone-only">{languages}{languages && choices ? <hr className="lz-menu-line" /> : null}{choices}{person ? <hr className="lz-menu-line" /> : null}</div> : null}
          {person?.menu}
        </>
      ), person ? undefined : 'lz-phone-only') : null}
    </div>
  ) : null;
  return (
    <>
      <a className="lz-skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>{words.skip}</a>
      <header className="lz-top" data-lz-own={Number(Boolean(notices)) + Number(hasAccount)}>
        <button type="button" className={button} data-lz-toggle-side="" aria-expanded="false" aria-label={words.side} data-lz-name=""><Icon name="menu" /></button>
        <button type="button" className={button} data-lz-back={home} aria-label={words.back} data-lz-name=""><Icon name="arrow" /></button>
        {/* `PageHeader` puts the title and the buttons of the page here. Until then, and on a page below this one, it is the way to the page in the menu. */}
        <div className="lz-top-page">{open ? <Icon name={open.icon} /> : null}<div data-lz-page-title="" />{open ? <a href={open.href}>{open.name}</a> : null}</div>
        {search ? <div className="lz-top-mid"><button type="button" className="lz-btn lz-search-btn" data-lz-search="" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"><Icon name="search" /><span>{words.search}</span><kbd aria-hidden="true">Ctrl K</kbd></button></div> : null}
        <div className="lz-top-end">
          {tools}
          {languages ? list('languages', words.language, <Icon name="globe" />, languages, 'lz-from-tablet') : null}
          {choices ? list('looks', words.theme, <Icon name="sun" />, choices, 'lz-from-tablet') : null}
          <div className="lz-top-actions" data-lz-page-actions="" />
        </div>
      </header>
      <div className="lz-shell">
        {sections ? (
          <aside className="lz-side lz-side-areas" aria-label={words.side}>
            {mark}
            <nav className="lz-areas" aria-label={words.sections}>{allowed.filter(({ foot }) => !foot).map(opener)}</nav>
            <nav className="lz-nav" aria-label={words.menu}>
              {withPanel.map(section => (
                <div key={section.id} className="lz-area" id={`shell-area-${section.id}`} hidden={section !== shown} data-own={section === shown || undefined}>
                  <header>
                    <div><h2>{section.title}</h2><p>{words.pages}: <bdi className="lz-num">{formatNumber(section.pages.length, reader)}</bdi></p></div>
                  </header>
                  <div className="lz-box"><Icon name="search" /><input className="lz-input" dir="auto" autoComplete="off" placeholder={words.find} aria-label={words.find} data-lz-find-page="" /></div>
                  {section.pages.map(link)}
                  <p aria-live="polite" data-lz-no-page={words.noPage} />
                </div>
              ))}
            </nav>
            <div className="lz-side-end">{arrows}{allowed.filter(({ foot }) => foot).map(opener)}</div>
            {own}
          </aside>
        ) : (
          <aside className="lz-side" aria-label={words.side}>
            {mark}
            <nav className="lz-nav" aria-label={words.menu}>{allowed.flatMap(({ id, title, pages }) => [title ? <h2 key={`${id} title`}>{title}</h2> : null, ...pages.map(link)])}</nav>
            <div className="lz-side-end">{arrows}</div>
            {own}
          </aside>
        )}
        <main className="lz-main" id="main" tabIndex={-1}>{children}</main>
      </div>
    </>
  );
}

function Notices({ notices, unread, all }: { notices: readonly ShellNotice[]; unread: number; all: string | undefined }) {
  const words = useWords();
  const reader = useReader();
  const { now } = useDateSettings();
  const number = (Part: 'span' | 'bdi') => <Part data-lz-unread={unread}>{formatNumber(unread, reader)}</Part>;
  return (
    <div>
      <button type="button" className="lz-btn lz-btn-quiet lz-btn-icon lz-btn-counted lz-frame-btn" popoverTarget="shell-notices" data-lz-name="">
        <span className="lz-sr">{words.notices}<span data-lz-when-unread="" hidden={unread === 0}> ({words.fresh} {number('bdi')})</span></span>
        <Icon name="bell" />
        <span className="lz-count" aria-hidden="true" data-lz-when-unread="" hidden={unread === 0}>{number('span')}</span>
      </button>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it takes the focus when "Mark all as read" turns off */}
      <section className="lz-pop lz-list-pop lz-notices" id="shell-notices" popover="auto" tabIndex={-1} aria-label={words.notices}>
        <header><h2>{words.notices}</h2><button type="button" className="lz-btn lz-btn-quiet lz-btn-sm" data-lz-read-all="" disabled={unread === 0}>{words.readAll}</button></header>
        {notices.length ? (
          <ul>
            {notices.map(({ id, icon, text, time, href, unread: isFresh }) => (
              <li key={id}><a className={`lz-item lz-notice${isFresh ? ' lz-notice-new' : ''}`} data-lz-notice={id} href={href}><Icon name={icon} /><span><span>{text}</span><span className="lz-muted">{formatAgo(time, now ?? new Date(), reader)}<span className="lz-notice-state"> · {words.unread}</span></span></span></a></li>
            ))}
          </ul>
        ) : <p className="lz-item lz-muted">{words.none}</p>}
        {all ? <><hr className="lz-menu-line" /><a className="lz-item" href={all}>{words.all}</a></> : null}
      </section>
    </div>
  );
}
