/** @jsxImportSource react */
import { Fragment, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MenuButton } from '../actions/Menu';
import { Icon } from '../shared/Icon';
import { useTexts } from '../shared/reader';

export interface Crumb {
  text: string;
  href: string;
}
export interface BreadcrumbProps {
  /** The pages above this one, the highest first. */
  items: readonly Crumb[];
  /** The name of this page. */
  current: string;
  /** With more pages than this, those in the middle move into a menu. */
  maxItems?: number | undefined;
}

/** Where this page is. A long name is cut, and its whole text is still read out and shown by the browser. */
export function Breadcrumb({ items, current, maxItems = 3 }: BreadcrumbProps) {
  const texts = useTexts();
  const isLong = items.length > maxItems;
  const hidden = isLong ? items.slice(1, items.length - maxItems + 2) : [];
  const shown = isLong ? [...items.slice(0, 1), ...items.slice(items.length - maxItems + 2)] : items;
  return (
    <nav className="lz-crumbs" aria-label={texts.whereAmI}>
      <ol>
        {shown.map((item, i) => (
          <Fragment key={item.href}>
            <li>
              <a href={item.href} title={item.text}>
                {item.text}
              </a>
              <Icon name="next" />
            </li>
            {i === 0 && hidden.length ? (
              <li>
                <MenuButton icon="more" iconOnly size="sm" variant="quiet" label={texts.hiddenLevels} items={hidden.map(({ text, href }) => ({ text, href }))} />
                <Icon name="next" />
              </li>
            ) : null}
          </Fragment>
        ))}
        <li>
          <span aria-current="page" title={current}>
            {current}
          </span>
        </li>
      </ol>
    </nav>
  );
}

export interface PageHeaderProps {
  title: string;
  /** Beside the title, such as a badge. */
  status?: ReactNode;
  /** One line under the title, such as the number of records. */
  summary?: ReactNode;
  crumbs?: readonly Crumb[] | undefined;
  /** Buttons. The main one comes first. On a phone they go under the title. */
  actions?: ReactNode;
}

/** On a wide screen the header of `AppShell` holds the title and the buttons of a page. A page with a path above it keeps them. */
const usePlaces = (isTop: boolean) => {
  const [places, setPlaces] = useState<(Element | null)[]>([]);
  useLayoutEffect(() => {
    const wide = matchMedia('(min-width: 992px)');
    const show = () => setPlaces(isTop && wide.matches ? ['title', 'actions'].map(part => document.querySelector(`[data-lz-page-${part}]`)) : []);
    show();
    wide.addEventListener('change', show);
    return () => wide.removeEventListener('change', show);
  }, [isTop]);
  return places;
};

/** The top of a page, with its only `h1`. Inside `AppShell` the title and the buttons stand in the header on a wide screen. */
export function PageHeader({ title, status, summary, crumbs, actions }: PageHeaderProps) {
  const [top, end] = usePlaces(!crumbs?.length);
  const name = (
    <h1>
      {title} {status}
    </h1>
  );
  if (top && end) {
    return (
      <>
        {createPortal(name, top)}
        {createPortal(actions, end)}
        {summary ? <p className="lz-soft lz-page-head">{summary}</p> : null}
      </>
    );
  }
  return (
    <>
      {crumbs?.length ? <Breadcrumb items={crumbs} current={title} /> : null}
      <div className="lz-page-head">
        <div>
          {name}
          {summary ? <p className="lz-soft">{summary}</p> : null}
        </div>
        {actions ? <div className="lz-page-actions">{actions}</div> : null}
      </div>
    </>
  );
}
