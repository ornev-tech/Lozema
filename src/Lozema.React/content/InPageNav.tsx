/** @jsxImportSource react */
import { useEffect, useRef, useState } from 'react';

export interface PageSection {
  /** The `id` of the heading, or of the section around it. */
  id: string;
  title: string;
  /** One level more, not deeper. */
  items?: readonly Omit<PageSection, 'items'>[] | undefined;
}
export interface InPageNavProps {
  /** What the list is: "Sections of the settings". */
  label: string;
  items: readonly PageSection[];
}

/** The part of the window in which a heading counts as reached. */
const REACHED = 0.3;

const currentOf = (ids: readonly string[], chosen: string | null) => {
  const places = ids.flatMap(id => {
    const element = document.getElementById(id);
    return element ? [{ id, top: element.getBoundingClientRect().top }] : [];
  });
  /* Short sections at the end of a page never reach its top. The one that was asked for counts while it can be seen. */
  const asked = places.find(place => place.id === chosen);
  if (asked && asked.top >= 0 && asked.top < window.innerHeight) return asked.id;
  const { scrollHeight, scrollTop, clientHeight } = document.documentElement;
  if (scrollTop > 0 && scrollHeight - scrollTop - clientHeight < 2) return places.at(-1)?.id ?? null;
  return (places.findLast(place => place.top <= window.innerHeight * REACHED) ?? places[0])?.id ?? null;
};

/** The headings of a long page as links. The one that is being read is marked while the page scrolls. */
export function InPageNav({ label, items }: InPageNavProps) {
  const chosen = useRef<string | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const ids = items.flatMap(item => [item.id, ...(item.items ?? []).map(({ id }) => id)]).join(' ');
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setCurrent(currentOf(ids.split(' '), chosen.current));
      });
    };
    const forget = () => {
      chosen.current = null;
    };
    look();
    /* Captured, because the page may scroll inside a box of its own. */
    document.addEventListener('scroll', look, { capture: true, passive: true });
    window.addEventListener('resize', look);
    window.addEventListener('wheel', forget, { passive: true });
    window.addEventListener('touchmove', forget, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', look, { capture: true });
      window.removeEventListener('resize', look);
      window.removeEventListener('wheel', forget);
      window.removeEventListener('touchmove', forget);
    };
  }, [ids]);
  const link = ({ id, title }: Omit<PageSection, 'items'>, isInner: boolean) => (
    <a
      key={id}
      href={`#${id}`}
      className={isInner ? 'lz-inner' : undefined}
      aria-current={id === current ? 'location' : undefined}
      onClick={() => {
        chosen.current = id;
        setCurrent(id);
      }}
    >
      {title}
    </a>
  );
  return (
    <nav className="lz-tabs-list" aria-label={label}>
      {items.flatMap(item => [link(item, false), ...(item.items ?? []).map(inner => link(inner, true))])}
    </nav>
  );
}
