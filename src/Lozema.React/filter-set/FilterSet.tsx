/** @jsxImportSource react */
import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { announce, Field, FilterBar, IconButton, Tags, type FilterBarProps } from '../index';
import { inOrder, isShown } from './look';
import { useWords } from './words';

/* A bar without its window stays light, and few people open it often. */
const ChooseFilters = lazy(async () => ({ default: (await import('./ChooseFilters')).ChooseFilters }));

export interface SetFilter {
  id: string;
  /** The name above the control, in the dialog and in the line of active filters. */
  label: string;
  /** One control, or several with `group`. */
  control: ReactNode;
  group?: boolean | undefined;
  /** Its value in words, such as "last 30 days"; `null` while it filters nothing. */
  active: string | null;
  /** Takes only this filter away. */
  onRemove: () => void;
  /** It cannot be hidden. */
  required?: boolean | undefined;
}
export interface FilterSetProps extends Omit<FilterBarProps, 'count' | 'children'> {
  /** All filters that the list knows, also those that are not shown. */
  filters: readonly SetFilter[];
  /** The ids of the filters above the list, in their order. A plain list, to be kept for the person or in a saved view. */
  shown: readonly string[];
  onShown: (shown: string[]) => void;
  /** What a person who chose nothing sees. The dialog goes back to it. */
  usual: readonly string[];
}

/** The filters above a list, where people choose which ones they see. All active ones stand in words below, also the hidden ones, and each can be taken away. */
export function FilterSet({ filters, shown, onShown, usual, tools, ...bar }: FilterSetProps) {
  const words = useWords();
  const box = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const all = inOrder(filters, shown);
  const active = all.flatMap(({ id, label, active: said }) => (said === null ? [] : [{ value: id, text: `${label}: ${said}` }]));
  const inWords = active.map(one => one.text).join('. ');
  const told = useRef(inWords);
  const tagHadFocus = useRef(false);
  const tell = useEffectEvent(() => {
    /* Not when the page opens. */
    if (told.current === inWords) return;
    told.current = inWords;
    announce(inWords ? `${words.active}: ${inWords}` : words.none);
    /* With the last tag its line goes away, and the focus must stay in the bar. */
    if (!inWords && tagHadFocus.current) box.current?.querySelector<HTMLElement>('input, button')?.focus();
    tagHadFocus.current = false;
  });
  useEffect(() => tell());
  return (
    <div ref={box} className="lz-filter-set">
      <FilterBar {...bar} count={active.length} tools={<>{tools}<IconButton icon="gear" label={words.choose} aria-haspopup="dialog" onClick={() => setOpen(true)} /></>}>
        {all.filter(one => isShown(one, shown)).map(({ id, label, control, group }) => <Field key={id} label={label} group={group}>{control}</Field>)}
      </FilterBar>
      {active.length ? (
        <Tags label={words.active} items={active} onRemove={id => {
          tagHadFocus.current = true;
          filters.find(one => one.id === id)?.onRemove();
        }} />
      ) : null}
      <Suspense>{isOpen ? <ChooseFilters filters={filters} shown={shown} usual={usual} onClose={() => setOpen(false)} onSave={next => { setOpen(false); onShown(next); }} /> : null}</Suspense>
    </div>
  );
}
