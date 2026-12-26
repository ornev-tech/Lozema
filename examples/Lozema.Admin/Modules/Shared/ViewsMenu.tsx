/** @jsxImportSource react */
import { arrangeColumns, arrangedColumns } from '@lozema/bridge/list-parts';
import { showToast } from '@lozema/react';
import { SavedViews } from '@lozema/react/grid-tools';
import type { ViewColumn } from '@lozema/react/view-content';
import type { ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useEffectEvent, useState } from 'react';
import type { PanelsGrid } from './ListPanels.tsx';
import { ask, say } from './page.tsx';
import type { Known, Shown, ViewsData } from './views.ts';
import { contentOf, shownIn } from './viewStore.ts';

interface Answer extends ServiceResponse, ViewsData { Saved?: number }
interface Props {
  /** The name of the list in SavedViews.cs. */
  list: string;
  data: ViewsData;
  view: number | null;
  shown: Shown;
  /** The same filters as the page itself would write them, so that an older view is not taken for a changed one. */
  tidy: (address: string) => string;
  /** Another view is open now. `shown` is missing when the list already shows it. */
  onView: (view: number | null, shown?: Shown) => void;
  /** The list whose columns belong to its views. On a phone it has none. */
  grid?: (PanelsGrid & { hasOwnColumns: boolean; hearColumns: (tell: () => void) => () => void; holdColumns: (isHeld: boolean) => void }) | undefined;
  /** The columns and fields that this person may see. What a shared view has besides them is left out. */
  known?: Known | undefined;
}
const columnsOf = (grid: PanelsGrid): ViewColumn[] => arrangedColumns(grid).map(({ id, isShown, isPinned, width }) => ({ id, isShown, width: width && Math.round(width), isPinned: isPinned === 'end' ? 'end' : isPinned ? 'start' : undefined }));

/** The saved views of a list. */
export default function ViewsMenu({ list, data, view, shown, tidy, onView, grid: given, known }: Props) {
  const grid = given?.isPhone ? undefined : given;
  const [{ Views: views, First: first, CanShare: canShare }, setData] = useState(data);
  /* The columns now, and as the open view has them. A view without columns leaves those that the person arranged. */
  const [columns, setColumns] = useState<{ now?: ViewColumn[]; kept?: string }>({});
  const contentIn = (id: number | null) => views.find(one => one.Id === id)?.Content ?? '';
  const stored = shownIn(contentIn(view), known);
  /* The filters above the list are part of a view only when it holds them. Otherwise they are the person's own arrangement. */
  const now = contentOf({ ...shown, filters: stored.filters && shown.filters });
  const isChanged = now !== contentOf({ ...stored, address: tidy(stored.address) }) || (columns.kept !== undefined && JSON.stringify(columns.now) !== columns.kept);
  const read = () => (grid?.hasOwnColumns ? columnsOf(grid) : undefined);
  const setLook = (content: string) => {
    if (!grid) return;
    const wanted = shownIn(content, known).columns;
    grid.holdColumns(wanted !== undefined);
    if (wanted) arrangeColumns(grid, wanted);
    const next = read();
    setColumns({ ...(next ? { now: next } : {}), ...(wanted ? { kept: JSON.stringify(next) } : {}) });
  };
  const start = useEffectEvent(() => {
    const content = contentIn(view);
    if (shownIn(content, known).isPartial) tellPartial();
    setLook(content);
  });
  const hear = useEffectEvent(() => setColumns(before => { const next = read(); return { ...before, ...(next ? { now: next } : {}) }; }));
  useEffect(() => {
    /* The cells are drawn by React too, which cannot happen in the middle of this drawing. */
    queueMicrotask(() => start());
    return grid?.hearColumns(() => hear());
  }, [grid]);
  const call = async (service: string, request: object) => {
    const answer = await ask<Answer>(`Settings/SavedView/${service}`, { List: list, ...request });
    setData(answer);
    return answer;
  };
  const save = async (request: object) => {
    const own = read();
    const answer = await call('Save', { ...request, Content: contentOf(shown, own) });
    grid?.holdColumns(own !== undefined);
    setColumns(own ? { now: own, kept: JSON.stringify(own) } : {});
    return answer;
  };
  const open = (id: number | null) => {
    const content = contentIn(id);
    const { isPartial, address, sort, filters } = shownIn(content, known);
    if (isPartial) tellPartial();
    onView(id, { address, sort, filters });
    setLook(content);
  };
  return (
    <SavedViews views={views.map(one => ({ id: String(one.Id), name: one.Name, shared: one.Shared, readOnly: one.ReadOnly, favorite: one.Favorite, owner: one.Owner }))} current={view === null ? null : String(view)} first={first ? String(first) : null}
      canShare={canShare} changed={isChanged}
      onOpen={id => open(id === null ? null : Number(id))}
      onCreate={async ({ name, shared }) => { const { Saved } = await save({ Name: name, Shared: shared }); onView(Saved ?? null); }}
      onSave={id => save({ Id: Number(id) })}
      onRename={(id, { name, shared }) => call('Save', { Id: Number(id), Name: name, Shared: shared })}
      onRemove={async id => { await call('Delete', { Id: Number(id) }); open(null); }}
      onFirst={id => call('SetFirst', { Id: id === null ? null : Number(id) })}
      onFavorite={(id, favorite) => call('SetFavorite', { Id: Number(id), Favorite: favorite })} />
  );
}

/* The list shows other records than whoever made the view saw. */
function tellPartial() { showToast(say('Site.SavedViews.Partial'), { tone: 'warning' }); }
