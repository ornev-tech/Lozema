/** @jsxImportSource react */
import { Button, ConfirmDialog, Field, FilterBar, RowActions, Select, showToast, Toasts } from '@lozema/react';
import { gridPageInit, resolveUrl, stringFormat, type ListResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PageActions } from '../../Shared/PageActions.tsx';
import { liveCells } from '../../Shared/liveCells.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';
import { ListColumnFilters, ListLook, ListQuery, ListViews, withAsked } from '../../Shared/tools.tsx';
import { useViews } from '../../Shared/useViews.ts';
import { openingOf, type Shown } from '../../Shared/views.ts';
import { layoutOf } from '../../Shared/keepLayout.ts';
import { ask, inPage, pageData, say } from '../../Shared/page.tsx';
import { NO_FILTERS, personFields, readFilters, writeFilters, type Filters, type PageData, type Person, type Role } from '../people.ts';
import { PeopleGrid, personTitle } from './PeopleGrid.tsx';

const page = pageData<PageData>();
const text = (key: string) => say(`Site.People.${key}`);
const fields = personFields(personTitle, text);
const opening = await openingOf(location.search, page.Views!);
const filtersIn = (address: string) => withAsked(readFilters(address), fields);
const initial = await filtersIn(opening.address);
const PersonPanel = lazy(() => import('./PersonPanel.tsx'));
/** Set by React below. The grid of the framework calls it. */
const heard: { open?: (id: number) => void } = {};
const { place, Cells } = liveCells<Person>();
const grid = new PeopleGrid({ element: '#list', filters: initial, layout: layoutOf('people', page.Views!.Layout), onOpen: id => heard.open?.(id), actions: place });
grid.prepare(initial, opening.sort);
gridPageInit(grid);

function PeopleTop({ roles }: { roles: readonly Role[] }) {
  const [filters, setFilters] = useState(initial);
  const [opened, setOpened] = useState<number | 'new' | null>(null);
  useEffect(() => { heard.open = setOpened; }, []);
  const [stopping, setStopping] = useState<Person | null>(null);
  const { withPassword, dialog } = usePasswordAgain();
  const setActive = async ({ UserId, DisplayName }: Person, isActive: boolean) => {
    await withPassword(() => ask('Administration/User/Update', { EntityId: UserId, Entity: { IsActive: isActive ? 1 : 0 } }));
    setStopping(null);
    showToast(stringFormat(text(isActive ? 'IsTurnedOn' : 'IsTurnedOff'), DisplayName));
    grid.refresh();
  };
  const copyEmail = (email: string) => navigator.clipboard.writeText(email).then(() => showToast(text('EmailCopied')), () => showToast(text('EmailNotCopied'), { tone: 'danger' }));
  const { view, sort, setSort, keep } = useViews(grid, opening);
  const change = (part: Partial<Filters>) => {
    const next = { ...filters, ...part };
    setFilters(next);
    keep(writeFilters(next));
    grid.filterBy(next);
  };
  const openView = async (id: number | null, shown?: Shown) => {
    const next = shown ? await filtersIn(shown.address) : filters;
    keep(writeFilters(next), id);
    if (!shown) return;
    setFilters(next);
    setSort(shown.sort);
    grid.prepare(next, shown.sort);
    grid.filterBy(next);
  };
  return (
    <>
      <FilterBar search={filters.q} query={<ListQuery fields={fields} value={filters.q} hint={text('PeopleHint')} onChange={change} />} count={[filters.role, filters.status].filter(Boolean).length}
        onClear={() => change(NO_FILTERS)} tools={(
          <>
            <ListViews list="people" grid={grid} data={page.Views!} fields={fields} view={view} shown={{ address: writeFilters(filters), sort }} tidy={address => writeFilters(readFilters(address))} onView={(id, shown) => void openView(id, shown)} />
            <ListLook grid={grid} title="DisplayName" />
            <PageActions><Button variant="main" icon="plus" onClick={() => setOpened('new')}>{text('AddPerson')}</Button></PageActions>
          </>
        )}>
        <Field label={text('Role')}><Select items={roles.map(role => ({ value: String(role.RoleId), text: role.RoleName }))} value={filters.role} placeholder={text('AllRoles')} onChange={role => change({ role })} /></Field>
        <Field label={text('Status')}><Select items={[{ value: 'active', text: text('Active') }, { value: 'off', text: text('Off') }]} value={filters.status} placeholder={text('AllStatuses')} onChange={status => change({ status })} /></Field>
      </FilterBar>
      {opened === null ? null : <Suspense><PersonPanel key={opened} page={page} roles={roles} id={opened === 'new' ? null : opened} onClose={() => setOpened(null)} onSaved={() => grid.refresh()} /></Suspense>}
      <ListColumnFilters grid={grid} fields={fields} asked={filters.asked} onChange={change} />
      <Cells>{person => (
        <RowActions record={person.DisplayName} items={[
          { text: text('OpenPerson'), icon: 'edit', onSelect: () => setOpened(person.UserId) },
          { text: say('Site.Activity.Title'), icon: 'history', href: resolveUrl(`~/people/${person.UserId}/activity`) },
          ...(person.Email ? [{ text: text('CopyEmail'), icon: 'copy' as const, onSelect: () => void copyEmail(person.Email!) }] : []),
          /* Nobody turns off their own account. The server refuses it too. */
          ...(person.UserId === page.OwnId ? [] : ['separator' as const, person.IsActive === 1
            ? { text: text('TurnOff'), icon: 'stop' as const, danger: true, onSelect: () => setStopping(person) }
            : { text: text('TurnOn'), icon: 'check' as const, onSelect: () => { setActive(person, true).catch((error: Error) => showToast(error.message, { tone: 'danger' })); } }]),
        ]} />
      )}</Cells>
      <ConfirmDialog open={stopping !== null} danger title={stringFormat(text('TurnOffPerson'), stopping?.DisplayName ?? '')} confirmText={text('TurnOff')} cancelText={text('KeepActive')} onCancel={() => setStopping(null)} onConfirm={() => setActive(stopping!, false)}>
        {text('TurnOffPersonMeaning')}
      </ConfirmDialog>
      {dialog}
      <Toasts />
    </>
  );
}

const { Entities: roles = [] } = await ask<ListResponse<Role>>('Administration/Role/List', { Sort: ['RoleName'] });
createRoot(document.getElementById('filters')!).render(inPage(<PeopleTop roles={roles} />));
