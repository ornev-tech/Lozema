/** @jsxImportSource react */
import type { ReactNode } from 'react';

/** A titled part of an example page. */
export function Part({ title, wide = false, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className="lib-part">
      <h2>{title}</h2>
      <div className={wide ? undefined : 'lib-row'}>{children}</div>
    </section>
  );
}
