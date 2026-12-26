/** @jsxImportSource react */
import { formatNumber, normalize, search } from '@lozema/core';
import { useEffect, useId, useState } from 'react';
import { announce, Badge, Button, Callout, Checkbox, CloseButton, Dialog, Field, TextInput, ToggleButton, useReader, useTexts } from '../index';
import type { SavedView, SavedViewsProps } from './SavedViews';
import { fill, useWords } from './words';

/** The name of a new view, or another one for a view that is there. */
export function NameDialog({ title, start, taken, canShare, onSave, onClose }: { title: string; start: { name: string; shared: boolean }; taken: readonly string[]; canShare: boolean; onSave: (view: { name: string; shared: boolean }) => Promise<unknown>; onClose: () => void }) {
  const words = useWords();
  const texts = useTexts();
  const [name, setName] = useState(start.name);
  const [isShared, setShared] = useState(start.shared);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const save = async () => {
    if (isBusy) return;
    const wanted = name.trim();
    const problem = !wanted ? words.needName : taken.some(other => normalize(other) === normalize(wanted)) ? words.sameName : null;
    setError(problem);
    if (problem) return;
    setBusy(true);
    setFailed(null);
    try {
      await onSave({ name: wanted, shared: isShared });
      announce(words.saved);
      onClose();
    } catch (reason) {
      setFailed(reason instanceof Error && reason.message ? reason.message : texts.notSaved);
      setBusy(false);
    }
  };
  return (
    <Dialog open size="sm" title={title} dirty={name !== start.name || isShared !== start.shared} onClose={onClose} onSubmit={() => void save()} footer={<><Button type="submit" variant="main" busy={isBusy}>{texts.save}</Button><CloseButton /></>}>
      <div className="lz-column-filter">
        {failed ? <Callout tone="danger" title={failed} announce /> : null}
        <Field label={words.name} hint={words.nameHint} error={error} required><TextInput value={name} maxLength={80} onChange={next => {
          setName(next);
          setError(null);
        }} /></Field>
        {canShare ? <Checkbox label={words.share} checked={isShared} onChange={setShared} /> : null}
      </div>
    </Dialog>
  );
}

type AllViewsProps = Pick<SavedViewsProps, 'views' | 'current' | 'first' | 'onOpen' | 'onFavorite'> & { onClose: () => void };

/** Every view that this person sees, with a search. It comes with the first use: most people have a few, and those stand in the menu. */
export function AllViews({ views, current, first, onOpen, onFavorite, onClose }: AllViewsProps) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const list = useId();
  const [typed, setTyped] = useState('');
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /* A view keeps its place while its star changes. Otherwise it would jump away from the pointer. */
  const [ids] = useState(() => views.toSorted((one, other) => Number(other.favorite ?? false) - Number(one.favorite ?? false)).map(view => view.id));
  const all = ids.flatMap(id => views.find(view => view.id === id) ?? []);
  const found = typed.trim() ? search(all.map(view => ({ view, title: view.name, ...(view.owner ? { other: view.owner } : {}) })), typed).map(({ view }) => view) : all;
  const count = typed.trim() ? fill(words.viewsFound, formatNumber(found.length, reader)) : '';
  useEffect(() => { if (count) announce(count); }, [count]);
  const mark = async ({ id, favorite }: SavedView) => {
    if (busy || !onFavorite) return;
    setBusy(id);
    setFailed(null);
    try {
      await onFavorite(id, !favorite);
    } catch (reason) {
      setFailed(reason instanceof Error && reason.message ? reason.message : texts.notSaved);
    }
    setBusy(null);
  };
  return (
    <Dialog open size="sm" title={words.views} onClose={onClose} footer={<CloseButton />}>
      <div className="lz-column-filter">
        {failed ? <Callout tone="danger" title={failed} announce /> : null}
        <Field label={words.findView}><TextInput type="search" value={typed} aria-controls={list} onChange={setTyped} /></Field>
        {found.length ? (
          <ul id={list} className="lz-all-views" aria-label={words.views}>
            {found.map(view => (
              <li key={view.id}>
                {onFavorite ? <ToggleButton size="sm" variant="quiet" iconOnly icon="star" label={fill(words.favoriteOf, view.name)} pressed={Boolean(view.favorite)} aria-disabled={busy === view.id || undefined} onChange={() => void mark(view)} /> : null}
                <Button variant="quiet" className="lz-views" aria-current={view.id === current || undefined} onClick={() => {
                  onClose();
                  onOpen(view.id);
                }}>
                  <span><bdi>{view.name}</bdi>{view.owner ? <small> {fill(words.by, view.owner)}</small> : null}</span>
                </Button>
                {view.id === current ? <Badge tone="info">{words.isOpen}</Badge> : null}
                {view.id === first ? <Badge>{words.opensFirst}</Badge> : null}
                {view.shared ? <Badge>{words.sharedOne}</Badge> : null}
              </li>
            ))}
          </ul>
        ) : <p id={list}>{words.noViews}</p>}
      </div>
    </Dialog>
  );
}
