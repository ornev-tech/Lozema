/** @jsxImportSource react */
import { formatNumber, search } from '@lozema/core';
import { useRef, useState } from 'react';
import { announce, Button, Checkbox, CloseButton, Dialog, Field, IconButton, TextInput, useReader } from '../index';
import { inOrder, isShown, moved } from './look';
import { useWords } from './words';

export interface ChoosableFilter {
  id: string;
  label: string;
  required?: boolean | undefined;
}
interface ChooseFiltersProps {
  filters: readonly ChoosableFilter[];
  shown: readonly string[];
  usual: readonly string[];
  onClose: () => void;
  onSave: (shown: string[]) => void;
}
/** So many can be read without a search. */
const FEW = 8;

/** Which filters show, and in what order. Nothing changes above the list before it is saved. */
export function ChooseFilters({ filters, shown, usual, onClose, onSave }: ChooseFiltersProps) {
  const words = useWords();
  const reader = useReader();
  const list = useRef<HTMLUListElement>(null);
  const [order, setOrder] = useState(() => inOrder(filters, shown).map(one => one.id));
  const [on, setOn] = useState(() => filters.filter(one => isShown(one, shown)).map(one => one.id));
  const [typed, setTyped] = useState('');
  const all = inOrder(filters, order);
  const found = typed.trim() ? search(all.map(one => ({ one, title: one.label })), typed).map(({ one }) => one) : null;
  const move = (one: ChoosableFilter, by: -1 | 1) => {
    const at = order.indexOf(one.id);
    if (!order[at + by]) return;
    setOrder(moved(order, at, by));
    announce(words.moved.replace('#', one.label).replace('$', formatNumber(at + by + 1, reader)).replace('%', formatNumber(order.length, reader)));
    /* React may put the row in its new place by taking it out, and the focus goes with it. */
    const { activeElement: focused } = document;
    requestAnimationFrame(() => { if (focused instanceof HTMLElement && list.current?.contains(focused)) focused.focus(); });
  };
  return (
    <Dialog open title={words.choose} onClose={onClose} onSubmit={() => onSave(order.filter(id => on.includes(id)))} footer={<><Button type="submit" variant="main">{words.save}</Button><CloseButton /></>}>
      <div className="lz-choose-filters">
        <p className="lz-field-hint">{words.hint}</p>
        {filters.length > FEW ? <Field label={words.find}><TextInput type="search" value={typed} onChange={setTyped} /></Field> : null}
        {found?.length === 0 ? <output>{words.nothing}</output> : (
          <ul ref={list} aria-label={words.choose}>
            {(found ?? all).map(one => {
              const at = order.indexOf(one.id);
              return (
                <li key={one.id}>
                  <Checkbox label={one.label} hint={one.required ? words.always : undefined} disabled={one.required} checked={on.includes(one.id)} onChange={isOn => setOn(isOn ? [...on, one.id] : on.filter(id => id !== one.id))} />
                  {/* Among the found ones a step would go past filters that are out of sight. */}
                  {found ? null : (
                    <>
                      <IconButton size="sm" variant="quiet" icon="up" label={words.earlier.replace('#', one.label)} aria-disabled={at === 0 || undefined} onClick={() => move(one, -1)} />
                      <IconButton size="sm" variant="quiet" icon="down" label={words.later.replace('#', one.label)} aria-disabled={at === order.length - 1 || undefined} onClick={() => move(one, 1)} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Button size="sm" onClick={() => {
          setOrder(inOrder(filters, usual).map(one => one.id));
          setOn(filters.filter(one => isShown(one, usual)).map(one => one.id));
          setTyped('');
        }}>{words.usual}</Button>
      </div>
    </Dialog>
  );
}
