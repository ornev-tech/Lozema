/** @jsxImportSource react */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../shared/Icon';
import { SHOW } from '../shared/reveal';

export interface FormSectionProps {
  title: string;
  description?: ReactNode;
  /** The title closes and opens it. A closed section opens by itself when a field in it has an error. */
  collapsible?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onToggle?: ((open: boolean) => void) | undefined;
  /** Beside the title, for a section that does not collapse. */
  actions?: ReactNode;
  children: ReactNode;
}

/** Fields that belong together. They stand in two columns where there is room; `lz-wide` on a field takes the whole row. */
export function FormSection({ collapsible = false, ...props }: FormSectionProps) {
  return collapsible ? <Collapsible {...props} /> : <Plain {...props} />;
}

function Plain({ title, description, actions, children }: FormSectionProps) {
  const id = useId();
  return (
    <section className="lz-section" aria-labelledby={id}>
      <header>
        <div>
          <h2 id={id}>{title}</h2>
          {description ? <p className="lz-soft">{description}</p> : null}
        </div>
        {actions}
      </header>
      <div className="lz-section-body">{children}</div>
    </section>
  );
}

function Collapsible({ title, description, defaultOpen = true, onToggle, children }: FormSectionProps) {
  const [isOpen, setOpen] = useState(defaultOpen);
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const place = box.current;
    if (!place) return undefined;
    const open = () => setOpen(true);
    const openForError = () => {
      if (place.querySelector('[aria-invalid="true"]')) open();
    };
    openForError();
    /* Fields find some of their errors by themselves, so the page cannot tell the section. */
    const watch = new MutationObserver(openForError);
    watch.observe(place, { subtree: true, childList: true, attributeFilter: ['aria-invalid'] });
    place.addEventListener(SHOW, open);
    return () => {
      watch.disconnect();
      place.removeEventListener(SHOW, open);
    };
  }, []);
  return (
    <details
      ref={box}
      className="lz-section"
      open={isOpen}
      onToggle={event => {
        const { open } = event.currentTarget;
        setOpen(open);
        if (open !== isOpen) onToggle?.(open);
      }}
    >
      <summary>
        <Icon name="next" />
        <h2>{title}</h2>
      </summary>
      <div className="lz-section-body">
        {description ? <p className="lz-soft lz-wide">{description}</p> : null}
        {children}
      </div>
    </details>
  );
}
