/** @jsxImportSource react */
import type { AnyIcon } from '@lozema/core';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { Icon } from '../index';
import { useWords } from './words';

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'children'> {
  /** Without an address the link cannot be used now. It stays as text, and `reason` says why. */
  href?: string | undefined;
  /** Before the words. */
  icon?: AnyIcon | undefined;
  /** Opens a window of its own. The words say so, and the page there cannot reach this one. */
  external?: boolean | undefined;
  /** Why the link cannot be used now, such as "after shipping". */
  reason?: string | undefined;
  children: ReactNode;
}

/** Leads to a page, a file or another site. Color and weight mark it, never a line below it. */
export function Link({ href, icon, external, reason, children, ...rest }: LinkProps) {
  const words = useWords();
  const sign = icon ? <><Icon name={icon} /> </> : null;
  if (!href) return <span className="lz-muted">{sign}{children}{reason ? `: ${reason}` : null}</span>;
  return external
    ? <a {...rest} href={href} target="_blank" rel="noopener noreferrer">{sign}{children} ({words.opensNew})</a>
    : <a {...rest} href={href}>{sign}{children}</a>;
}
