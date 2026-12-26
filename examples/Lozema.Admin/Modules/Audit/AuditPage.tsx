/** @jsxImportSource react */
import { Toasts } from '@lozema/react';
import { gridPageInit, serviceCall, type ListResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { AuditFilters, title, type Person } from './AuditFilters.tsx';
import { AuditGrid } from './AuditGrid.tsx';
import { entryFields, readFilters, writeFilters, type Entry, type Filters, type Names } from './entries.ts';
import { ExportMenu } from '../Shared/ExportMenu.tsx';
import { layoutOf } from '../Shared/keepLayout.ts';
import { inPage, pageData } from '../Shared/page.tsx';
import { ListColumnFilters, ListLook, ListViews, withAsked } from '../Shared/tools.tsx';
import { useViews } from '../Shared/useViews.ts';
import { openingOf, type Shown, type ViewsData } from '../Shared/views.ts';

const { Names: names, Views: views, MaySeePeople: maySeePeople = false } = pageData<{ Names: Names; Views: ViewsData; MaySeePeople?: boolean }>();
const EntryPanel = lazy(() => import('./EntryPanel.tsx'));
const opening = await openingOf(location.search, views);
const fields = entryFields(title, names);
const filtersIn = (address: string) => withAsked(readFilters(address), fields);
const initial = await filtersIn(opening.address);

/** The entry that is open. The grid of the framework sets it, and React shows it. */
const opened = {
  entry: null as Entry | null,
  changed: () => { /* React puts its own function here. */ },
  set(entry: Entry | null) { opened.entry = entry; opened.changed(); },
  subscribe(changed: () => void) { opened.changed = changed; return () => { opened.changed = () => {}; }; },
};

const grid = new AuditGrid({ element: '#entries', names, filters: initial, layout: layoutOf('audit', views.Layout), onOpen: opened.set });
gridPageInit(grid);

function OpenEntry() {
  const entry = useSyncExternalStore(opened.subscribe, () => opened.entry);
  return entry && (
    <Suspense><EntryPanel names={names} maySeePeople={maySeePeople} entry={entry} onClose={() => opened.set(null)} /></Suspense>
  );
}

/** The entries stand in the order of time, so a view of them has only filters. */
function AuditTop({ people }: { people: readonly Person[] }) {
  const [filters, setFilters] = useState(initial);
  const { view, keep } = useViews(grid, opening);
  const show = (next: Filters, open = view) => {
    setFilters(next);
    keep(writeFilters(next), open);
    grid.filterBy(next);
  };
  const openView = async (id: number | null, shown?: Shown) => (shown ? show(await filtersIn(shown.address), id) : keep(writeFilters(filters), id));
  return (
    <AuditFilters names={names} fields={fields} people={people} filters={filters} onChange={next => show(next)} onRefresh={() => grid.refresh()} more={(
      <>
        <ListViews list="audit" grid={grid} data={views} fields={fields} view={view} shown={{ address: writeFilters(filters), sort: [] }} tidy={address => writeFilters(readFilters(address))} onView={(id, shown) => void openView(id, shown)} />
        <ListLook grid={grid} title="Time" />
        <ExportMenu service="Audit/AuditEntry/Export" request={() => grid.exportRequest()} grid={grid} />
        <ListColumnFilters grid={grid} fields={fields} asked={filters.asked} onChange={part => show({ ...filters, ...part })} />
      </>
    )} />
  );
}

const { Entities: people = [] } = await serviceCall<ListResponse<Person>>({ service: 'Audit/AuditEntry/People', request: {} });
createRoot(document.getElementById('filters')!).render(inPage(<><AuditTop people={people} /><OpenEntry /><Toasts /></>));
