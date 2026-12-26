/** @jsxImportSource react */
import { CopyButton } from '@lozema/react';

/** A piece of code with a button that copies it. `label` says what it is. */
export function Code({ code, label, copy }: { code: string; label: string; copy: string }) {
  return (
    <div className="site-code-box" dir="ltr">
      <CopyButton value={code} label={copy} />
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section className="site-code" tabIndex={0} aria-label={label}><pre><code>{code}</code></pre></section>
    </div>
  );
}
