/** @jsxImportSource react */
import { CopyButton } from '../index';
import { classes } from '../shared/styles';
import { useWords } from './words';

export interface CodeBlockProps {
  code: string;
  /** What the code is, for screen readers, such as "Answer of the server". */
  label: string;
  /** Written above the code, such as the name of a file or a language. */
  title?: string | undefined;
  /** Numbers before the lines. They are not copied. */
  numbers?: boolean | undefined;
  /** The numbers of lines to point out, from 1. */
  marked?: readonly number[] | undefined;
  /** Breaks long lines instead of scrolling sideways. */
  wrap?: boolean | undefined;
}

/** Code, always from left to right, with a button that copies it. */
export function CodeBlock({ code, label, title, numbers = false, marked = [], wrap = false }: CodeBlockProps) {
  const words = useWords();
  const lines = code.replace(/\n$/, '').split('\n');
  return (
    <div className={classes('lz-code', numbers && 'lz-code-numbers', wrap && 'lz-code-wrap')} dir="ltr">
      <div className="lz-code-head">
        <bdi className="lz-muted">{title}</bdi>
        <CopyButton value={code} label={words.copy} />
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section tabIndex={0} aria-label={label}>
        <pre><code>{lines.map((line, index) => {
          const isMarked = marked.includes(index + 1);
          const Tag = isMarked ? 'mark' : 'span';
          return <Tag key={index} className="lz-code-line">{`${line}\n`}</Tag>;
        })}</code></pre>
      </section>
    </div>
  );
}
