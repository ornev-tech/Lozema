/** @jsxImportSource react */
import { lazy, Suspense, useState } from 'react';
import { announce, Callout, ConfirmDialog, MenuButton, useTexts, type MenuEntry } from '../index';
import { useIsWide } from '../shared/useIsWide';
import { fill, useWords } from './words';

/* Both windows come with their first use: a page that opens shows only the menu. */
const AllViews = lazy(async () => ({ default: (await import('./AllViews')).AllViews }));
const NameDialog = lazy(async () => ({ default: (await import('./AllViews')).NameDialog }));
/** So many stand in the menu. The others are found in a window with a search. */
const MOST = 10;

export interface SavedView {
  id: string;
  name: string;
  /** Everyone who opens this list sees it. */
  shared?: boolean | undefined;
  /** This person may not change, rename or delete it. The server checks this again. */
  readOnly?: boolean | undefined;
  /** It stands first for this person. The mark belongs to the person, also on a shared view. */
  favorite?: boolean | undefined;
  /** Who made a shared view. */
  owner?: string | undefined;
}
export interface SavedViewsProps {
  views: readonly SavedView[];
  /** The view that is open, or `null` for the standard one. */
  current: string | null;
  /** The view this list opens with, or `null` for the standard one. */
  first?: string | null | undefined;
  /** The columns, the order or the filters are no longer as the open view has them. */
  changed: boolean;
  /** Opens a view, `null` for the standard one. The open one is opened again to undo changes. */
  onOpen: (id: string | null) => void;
  /** Saves the list as it is now under a new name, and opens it. An error with a message is shown. */
  onCreate: (view: { name: string; shared: boolean }) => Promise<unknown>;
  /** Saves the list as it is now in the open view. */
  onSave: (id: string) => Promise<unknown>;
  onRename: (id: string, view: { name: string; shared: boolean }) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
  /** Lets the list open with this view. Without it the choice is not offered. */
  onFirst?: ((id: string | null) => Promise<unknown>) | undefined;
  /** Puts a view first for this person, or takes that back. Without it the choice is not offered. */
  onFavorite?: ((id: string, favorite: boolean) => Promise<unknown>) | undefined;
  /** This person may share views. */
  canShare?: boolean | undefined;
}

/** Named sets of columns, order and filters of one list. The page keeps what is in them. */
export function SavedViews({ views, current, first = null, changed, onOpen, onCreate, onSave, onRename, onRemove, onFirst, onFavorite, canShare = false }: SavedViewsProps) {
  const words = useWords();
  const texts = useTexts();
  const isWide = useIsWide();
  const [asked, setAsked] = useState<'new' | 'rename' | 'remove' | 'all' | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const open = views.find(view => view.id === current);
  const canChange = open !== undefined && !open.readOnly;
  const name = open?.name ?? words.standard;
  const shown = `${name}${changed ? ` (${words.changed})` : ''}`;
  const label = `${words.views}: ${shown}`;
  const run = async (work: Promise<unknown>) => {
    setFailed(null);
    try {
      await work;
      announce(words.saved);
    } catch (reason) {
      setFailed(reason instanceof Error && reason.message ? reason.message : texts.notSaved);
    }
  };
  const choice = (id: string | null, text: string): MenuEntry => ({ text, checked: id === (open?.id ?? null), choice: 'one', onSelect: () => onOpen(id) });
  const group = (title: string, list: readonly SavedView[]): MenuEntry[] => (list.length ? [{ title }, ...list.map(view => choice(view.id, view.name))] : []);
  /* The favorites come first, and the open view is never missing. */
  const isFirst = (view: SavedView) => Boolean(view.favorite) || view === open;
  const listed = views.length > MOST ? [...views.filter(isFirst), ...views.filter(view => !isFirst(view))].slice(0, Math.max(MOST, views.filter(isFirst).length)) : views;
  const items: MenuEntry[] = [
    choice(null, words.standard),
    ...group(words.favorites, listed.filter(view => view.favorite)),
    ...group(words.mine, listed.filter(view => !view.favorite && !view.shared)),
    ...group(words.shared, listed.filter(view => !view.favorite && view.shared)),
    ...(views.length > MOST || (onFavorite && views.length) ? [{ text: words.all, onSelect: () => setAsked('all') }] : []),
    'separator',
    ...(changed && canChange ? [{ text: words.saveChanges, onSelect: () => void run(onSave(open.id)) }] : []),
    ...(changed ? [{ text: words.undo, onSelect: () => onOpen(open?.id ?? null) }] : []),
    { text: words.saveNew, onSelect: () => setAsked('new') },
    ...(onFirst ? [(open?.id ?? null) === first ? { text: words.isDefault, disabled: true } : { text: words.makeDefault, onSelect: () => void run(onFirst(open?.id ?? null)) }] : []),
    ...(onFavorite && open ? [{ text: open.favorite ? words.unfavorite : words.favorite, onSelect: () => void run(onFavorite(open.id, !open.favorite)) }] : []),
    ...(canChange ? [{ text: words.rename, onSelect: () => setAsked('rename') }, { text: words.remove, danger: true, onSelect: () => setAsked('remove') }] : []),
  ];
  const taken = views.filter(view => asked === 'new' || view.id !== current).map(view => view.name);
  return (
    <>
      <MenuButton icon="cards" className="lz-views" label={isWide ? label : shown} aria-label={isWide ? undefined : label} items={items} />
      {failed ? <Callout tone="danger" title={failed} announce /> : null}
      <Suspense>
        {asked === 'new' ? <NameDialog title={words.saveNew} start={{ name: '', shared: false }} taken={taken} canShare={canShare} onSave={onCreate} onClose={() => setAsked(null)} /> : null}
        {asked === 'rename' && open ? <NameDialog title={words.rename} start={{ name: open.name, shared: open.shared ?? false }} taken={taken} canShare={canShare} onSave={view => onRename(open.id, view)} onClose={() => setAsked(null)} /> : null}
        {asked === 'all' ? <AllViews views={views} current={open?.id ?? null} first={first} onOpen={onOpen} onFavorite={onFavorite} onClose={() => setAsked(null)} /> : null}
      </Suspense>
      <ConfirmDialog open={asked === 'remove' && open !== undefined} danger title={fill(words.removeAsk, name)} confirmText={words.remove} onCancel={() => setAsked(null)} onConfirm={async () => {
        if (open) await onRemove(open.id);
        setAsked(null);
        announce(words.removed);
      }}>{open?.shared ? words.removeShared : words.removeText}</ConfirmDialog>
    </>
  );
}
