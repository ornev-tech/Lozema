/** @jsxImportSource react */
import { Badge, Button, Field, Icon, Select, TextInput, Toasts, type Tone } from '@lozema/react';
import { gridPageInit } from '@serenity-is/corelib';
import type { Column } from '@serenity-is/sleekgrid';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ListGrid } from '@lozema/bridge/list-grid';
import { PageActions } from '../../Shared/PageActions.tsx';
import { drawn, inPage, momentText, say } from '../../Shared/page.tsx';
import { LETTERS, STATES, type Invitation, type InvitationState } from '../invitations.ts';

const TYPING_MS = 300;
const text = (key: string) => say(`Site.Invitations.${key}`);
const name = (field: string) => say(`Db.Administration.Invitation.${field}`);
const InvitationPanel = lazy(() => import('./InvitationPanel.tsx'));
/** Set by React below. The grid of the framework calls it. */
const heard: { open?: (invitation: Invitation) => void } = {};
const TONES: Record<InvitationState, Tone | undefined> = { pending: 'warning', expired: 'danger', accepted: 'success', withdrawn: undefined };

interface Filters { words: string; state: string | null }

/** A press on the name opens the invitation. */
class InvitationsGrid extends ListGrid<Invitation, Filters, { filters: Filters }> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Administration.InvitationsGrid');
  protected override getIdProperty() { return 'InvitationId'; }
  protected override getService() { return 'Administration/Invitation'; }
  protected override getInitialTitle(): string { return text('Title'); }
  protected override getDefaultSortBy(): string[] { return ['InvitationId desc']; }
  protected override toRequest({ words, state }: Filters) { return { ContainsText: words.trim(), State: state }; }
  protected override phoneLines(): [string, string?][] { return [['DisplayName', 'State'], ['Email', 'ExpiresDate']]; }
  protected override createColumns(): Column<Invitation>[] {
    const columns: Column<Invitation>[] = [
      { field: 'DisplayName', name: name('DisplayName'), width: 190, format: ({ item }) => {
        if (!item) return '';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open';
        open.setAttribute('aria-haspopup', 'dialog');
        open.textContent = item.DisplayName;
        open.addEventListener('click', () => heard.open?.(item));
        return open;
      } },
      { field: 'Email', name: name('Email'), width: 240, format: ({ item }) => drawn(<span dir="ltr">{item?.Email}</span>) },
      { field: 'RoleNames', name: name('RoleNames'), width: 170, format: ({ item }) => drawn(<span className="host-line">{(item?.RoleNames?.split('\n') ?? []).map(role => <Badge key={role}>{role}</Badge>)}</span>) },
      { field: 'State', name: name('State'), width: 150, format: ({ item }) => item ? drawn(<span className="host-line"><Badge tone={TONES[item.State]}>{text(STATES[item.State])}</Badge></span>) : '' },
      { field: 'LetterState', name: name('LetterState'), width: 140, format: ({ item }) => item?.LetterState ? text(LETTERS[item.LetterState]) : '' },
      { field: 'ExpiresDate', name: name('ExpiresDate'), width: 160, format: ({ item }) => item ? drawn(<span className="lz-num lz-ltr">{momentText(item.ExpiresDate)}</span>) : '' },
      { field: 'InvitedBy', name: name('InvitedBy'), width: 160, format: ({ item }) => drawn(<bdi>{item?.InvitedBy}</bdi>) },
    ];
    return this.fit(columns.map(column => ({ ...column, sortable: true })));
  }
}
const NO_FILTERS: Filters = { words: '', state: null };
const grid = new InvitationsGrid({ element: '#list', filters: NO_FILTERS });
gridPageInit(grid);

function InvitationsTop() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [opened, setOpened] = useState<Invitation | 'new' | null>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { heard.open = setOpened; return () => clearTimeout(typing.current); }, []);
  const change = (part: Partial<Filters>, wait: number) => {
    const next = { ...filters, ...part };
    setFilters(next);
    clearTimeout(typing.current);
    typing.current = setTimeout(() => grid.filterBy(next), wait);
  };
  return (
    <>
      <search className="host-filters">
        <Field label={text('Search')}><TextInput type="search" start={<Icon name="search" />} placeholder={text('SearchHint')} value={filters.words} onChange={words => change({ words }, TYPING_MS)} /></Field>
        <Field label={name('State')}><Select items={Object.entries(STATES).map(([value, key]) => ({ value, text: text(key) }))} value={filters.state} placeholder={text('AllStates')} onChange={state => change({ state }, 0)} /></Field>
        <PageActions><div className="host-filter-ends"><Button variant="main" icon="plus" onClick={() => setOpened('new')}>{text('Invite')}</Button></div></PageActions>
      </search>
      {opened === null ? null : <Suspense><InvitationPanel key={opened === 'new' ? 'new' : opened.InvitationId} invitation={opened === 'new' ? null : opened} onClose={() => setOpened(null)} onSaved={() => grid.refresh()} /></Suspense>}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<InvitationsTop />));
