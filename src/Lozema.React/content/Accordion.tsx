/** @jsxImportSource react */
import { useId, type ReactNode } from 'react';
import { Icon } from '../index';

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
  open?: boolean | undefined;
}
export interface AccordionProps {
  items: readonly AccordionItem[];
  /** Opening one closes the others. */
  single?: boolean | undefined;
  level?: 2 | 3 | 4 | undefined;
  /** A section was opened or closed, also by the search of the browser. Load its content here. */
  onToggle?: ((id: string, open: boolean) => void) | undefined;
}

/** Sections that open and close. They use the details element, so the search of the browser finds and opens closed ones. */
export function Accordion({ items, single = false, level = 3, onToggle }: AccordionProps) {
  const id = useId();
  const Heading = `h${level}` as const;
  return (
    <div className="lz-accordion">
      {items.map(({ id: key, title, content, open }) => (
        <details key={key} name={single ? id : undefined} open={open} onToggle={onToggle ? event => { if (event.target === event.currentTarget) onToggle(key, event.currentTarget.open); } : undefined}>
          <summary>
            <Icon name="next" />
            <Heading>{title}</Heading>
          </summary>
          <div>{content}</div>
        </details>
      ))}
    </div>
  );
}
