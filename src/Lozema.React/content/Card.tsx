/** @jsxImportSource react */
import { useId, type ReactNode } from 'react';
import { Skeleton, type Tone } from '../index';
import { classes } from '../shared/styles';

export interface CardProps {
  title: string;
  /** The level of the heading, so that the headings of the page follow each other. */
  level?: 2 | 3 | 4 | undefined;
  /** Makes the title a link. The rest of the card stays free: its text can be marked and its buttons do their own work. */
  href?: string | undefined;
  tone?: Tone | undefined;
  /** At the end of the title line, such as a badge or a menu. */
  actions?: ReactNode;
  footer?: ReactNode;
  /** A picture over the whole width at the top. Give `text` when it says something that the card does not. */
  cover?: { src: string; text?: string | undefined } | undefined;
  /** The content is on its way: gray shapes stand in its place. */
  loading?: boolean | undefined;
  children: ReactNode;
}

/** Content that belongs together, on its own surface. */
export function Card({ title, level = 2, href, tone, actions, footer, cover, loading = false, children }: CardProps) {
  const id = useId();
  const Heading = `h${level}` as const;
  return (
    <section className={classes('lz-card', tone && `lz-card-${tone}`)} aria-labelledby={id} aria-busy={loading || undefined}>
      {cover ? <img src={cover.src} alt={cover.text ?? ''} className="lz-card-cover" loading="lazy" /> : null}
      <header>
        <Heading id={id}>{href ? <a href={href}>{title}</a> : title}</Heading>
        {actions}
      </header>
      <div className="lz-card-body">{loading ? <Skeleton shape="record" count={3} /> : children}</div>
      {footer ? <footer>{footer}</footer> : null}
    </section>
  );
}
