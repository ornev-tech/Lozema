/** @jsxImportSource react */
import type { ReactNode } from 'react';
import { useWords } from './words';

export interface FooterProps {
  /** Who owns the application, such as "© 2026 Lozema". */
  children?: ReactNode;
  /** The version that runs, so that people can name it when they ask for help. */
  version?: string | undefined;
  /** Legal pages, such as terms and privacy. Not a map of the site. */
  links?: readonly { text: string; href: string }[] | undefined;
}

/** One quiet line at the foot of a page: the owner, the legal pages and the version. */
export function Footer({ children, version, links = [] }: FooterProps) {
  const words = useWords();
  return (
    <footer className="lz-footer lz-small lz-muted">
      {children ? <span>{children}</span> : null}
      {links.length ? <nav aria-label={words.links}>{links.map(({ text, href }) => <a key={href} href={href}><bdi>{text}</bdi></a>)}</nav> : null}
      {version ? <span>{words.version} <bdi className="lz-num lz-ltr">{version}</bdi></span> : null}
    </footer>
  );
}
