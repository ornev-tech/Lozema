/** @jsxImportSource react */
import { Button, Callout, CheckboxGroup, ConfirmDialog, ErrorSummary, Field, Icon, showToast, SidePanel, TextInput, Toasts, type FormError } from '@lozema/react';
import { formatNumber } from '@lozema/core';
import { gridPageInit, stringFormat, type ListResponse, type RetrieveResponse, type SaveResponse } from '@serenity-is/corelib';
import type { Column } from '@serenity-is/sleekgrid';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ListGrid } from '@lozema/bridge/list-grid';
import { PageActions } from '../../Shared/PageActions.tsx';
import { ask, drawn, inPage, pageData, reader, Refusal, say } from '../../Shared/page.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';
import { sameSet, type PageData, type Role } from '../people.ts';

const RolePeople = lazy(() => import('./RolePeople.tsx').then(part => ({ default: part.RolePeople })));
const TYPING_MS = 300;
const page = pageData<PageData>();
const heard: { open?: (id: number) => void; people?: (role: Role) => void } = {};
const text = (key: string) => say(`Site.People.${key}`);
const name = (field: string) => say(`Db.Administration.Role.${field}`);

class RolesGrid extends ListGrid<Role, string, { filters: string }> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Administration.RolesGrid');
  protected override getIdProperty() { return 'RoleId'; }
  protected override getService() { return 'Administration/Role'; }
  protected override getInitialTitle(): string { return text('Roles'); }
  protected override toRequest(words: string) { return { ContainsText: words.trim() }; }
  protected override phoneLines(): [string, string?][] { return [['RoleName', 'PeopleCount'], ['RoleKey']]; }
  protected override createColumns(): Column<Role>[] {
    return this.fit([
      { field: 'RoleName', name: name('RoleName'), width: 300, sortable: true, format: ({ item }) => {
        if (!item) return '';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open';
        open.setAttribute('aria-haspopup', 'dialog');
        open.textContent = item.RoleName;
        open.addEventListener('click', () => heard.open?.(item.RoleId));
        return open;
      } },
      { field: 'RoleKey', name: name('RoleKey'), width: 260, sortable: true, format: ({ item }) => drawn(<span dir="ltr">{item?.RoleKey}</span>) },
      { field: 'PeopleCount', name: name('PeopleCount'), width: 140, sortable: true, format: ({ item }) => {
        if (!item) return '';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open lz-num';
        open.setAttribute('aria-haspopup', 'dialog');
        const count = formatNumber(item.PeopleCount ?? 0, reader);
        open.setAttribute('aria-label', `${count}: ${stringFormat(text('RolePeopleOpen'), item.RoleName)}`);
        open.textContent = count;
        open.addEventListener('click', () => heard.people?.(item));
        return open;
      } },
    ]);
  }
}
const grid = new RolesGrid({ element: '#list', filters: '' });
gridPageInit(grid);

interface RoleForm { RoleKey: string; RoleName: string; Rights: string[] }
const NEW_ROLE: RoleForm = { RoleKey: '', RoleName: '', Rights: [] };

/** The name of a role and its rights. Without an id it adds a role. */
function RolePanel({ id, onClose }: { id: number | null; onClose: () => void }) {
  const [saved, setSaved] = useState<{ id: number | null; form: RoleForm } | null>(id === null ? { id, form: NEW_ROLE } : null);
  const [form, setForm] = useState(NEW_ROLE);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const { withPassword, dialog } = usePasswordAgain();
  useEffect(() => {
    let isHere = true;
    if (id !== null) {
      Promise.all([ask<RetrieveResponse<Role>>('Administration/Role/Retrieve', { EntityId: id }), ask<ListResponse<string>>('Administration/RolePermission/List', { RoleId: id })]).then(([role, rights]) => {
        if (!isHere) return;
        const found = { RoleKey: role.Entity!.RoleKey, RoleName: role.Entity!.RoleName, Rights: rights.Entities ?? [] };
        setSaved({ id, form: found });
        setForm(found);
      }, (error: Error) => { if (isHere) setErrors([{ message: error.message }]); });
    }
    return () => { isHere = false; };
  }, [id]);
  const change = (part: Partial<RoleForm>) => setForm(now => ({ ...now, ...part }));
  const errorOf = (field: string) => errors.find(error => error.fieldId === `role-${field}`)?.message;
  const fail = (found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); setBusy(false); };
  const refused = (error: unknown) => {
    const field = error instanceof Refusal && error.field && Object.hasOwn(NEW_ROLE, error.field) ? error.field : undefined;
    fail([{ message: (error as Error).message, ...(field ? { fieldId: `role-${field}` } : {}) }]);
  };
  const isAdministrator = saved?.form.RoleKey === page.AdministratorKey;
  const isDirty = saved !== null && (form.RoleName.trim() !== saved.form.RoleName || form.RoleKey !== saved.form.RoleKey || !sameSet(form.Rights, saved.form.Rights));

  /* Two services. What the first one saved is remembered, so trying again does not add the role twice. */
  const save = async () => {
    if (!saved) return;
    const missing = [form.RoleName.trim() ? null : ['RoleName', 'NameNeeded'], form.RoleKey.trim() ? null : ['RoleKey', 'KeyNeeded']].filter(one => one !== null).map(([field, message]) => ({ fieldId: `role-${field}`, message: text(message!) }));
    if (missing.length) return fail(missing);
    setBusy(true);
    let { id: savedId, form: base } = saved;
    try {
      if (savedId === null) {
        const answer = await withPassword(() => ask<SaveResponse>('Administration/Role/Create', { Entity: { RoleKey: form.RoleKey.trim(), RoleName: form.RoleName.trim() } }));
        savedId = Number(answer.EntityId);
      } else if (form.RoleName.trim() !== base.RoleName) {
        await withPassword(() => ask('Administration/Role/Update', { EntityId: savedId, Entity: { RoleName: form.RoleName.trim() } }));
      }
      base = { ...base, RoleKey: form.RoleKey, RoleName: form.RoleName.trim() };
      if (!sameSet(base.Rights, form.Rights)) await withPassword(() => ask('Administration/RolePermission/Update', { RoleId: savedId, Rights: form.Rights }));
      showToast(text('Saved'));
      grid.refresh();
      onClose();
    } catch (error) {
      setSaved({ id: savedId, form: base });
      if (savedId !== saved.id) grid.refresh();
      refused(error);
    }
  };
  const remove = async () => {
    setAsking(false);
    try {
      await withPassword(() => ask('Administration/Role/Delete', { EntityId: saved!.id }));
      showToast(text('RoleDeleted'));
      grid.refresh();
      onClose();
    } catch (error) {
      refused(error);
    }
  };
  return (
    <SidePanel open width="34rem" title={id === null ? text('AddRole') : saved?.form.RoleName ?? ''} dirty={isDirty} onClose={onClose}
      footer={<><Button variant="main" busy={isBusy} disabled={!isDirty} onClick={save}>{text('Save')}</Button>{saved === null || saved.id === null || isAdministrator ? null : <Button variant="danger" disabled={isBusy} onClick={() => setAsking(true)}>{text('DeleteRole')}</Button>}</>}>
      <div className="host-fields">
        <ErrorSummary errors={errors} attempt={attempt} />
        <Field id="role-RoleName" label={name('RoleName')} required error={errorOf('RoleName')}><TextInput maxLength={100} value={form.RoleName} onChange={RoleName => change({ RoleName })} /></Field>
        <Field id="role-RoleKey" label={name('RoleKey')} required hint={text('KeyHint')} error={errorOf('RoleKey')}><TextInput dir="ltr" maxLength={50} autoCapitalize="off" spellCheck={false} readOnly={saved?.id !== null} value={form.RoleKey} onChange={RoleKey => change({ RoleKey })} /></Field>
        {isAdministrator ? <Callout title={text('AllRights')} /> : page.Groups.map(group => (
          <Field key={group.Name} label={group.Name} group>
            <CheckboxGroup selectAll items={Object.entries(group.Rights).map(([value, label]) => ({ value, text: label }))} value={form.Rights.filter(key => key in group.Rights)}
              onChange={chosen => change({ Rights: [...form.Rights.filter(key => !(key in group.Rights)), ...chosen] })} />
          </Field>
        ))}
      </div>
      <ConfirmDialog open={isAsking} danger title={stringFormat(text('DeleteRoleQuestion'), saved?.form.RoleName)} confirmText={text('DeleteRole')} cancelText={text('KeepRole')} onCancel={() => setAsking(false)} onConfirm={remove}>
        {text('DeleteRoleMeaning')}
      </ConfirmDialog>
      {dialog}
    </SidePanel>
  );
}

function RolesTop() {
  const [words, setWords] = useState('');
  const [opened, setOpened] = useState<number | 'new' | null>(null);
  const [people, setPeople] = useState<Role | null>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { heard.open = setOpened; heard.people = setPeople; return () => clearTimeout(typing.current); }, []);
  return (
    <>
      <search className="host-filters">
        <Field label={text('Search')}><TextInput type="search" start={<Icon name="search" />} placeholder={text('RoleHint')} value={words} onChange={next => { setWords(next); clearTimeout(typing.current); typing.current = setTimeout(() => grid.filterBy(next), TYPING_MS); }} /></Field>
        <PageActions><div className="host-filter-ends"><Button variant="main" icon="plus" onClick={() => setOpened('new')}>{text('AddRole')}</Button></div></PageActions>
      </search>
      {opened === null ? null : <RolePanel key={opened} id={opened === 'new' ? null : opened} onClose={() => setOpened(null)} />}
      {people === null ? null : <Suspense><RolePeople role={people} ownId={page.OwnId} onClose={() => setPeople(null)} onChanged={() => grid.refresh()} /></Suspense>}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<RolesTop />));
