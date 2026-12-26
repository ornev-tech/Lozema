/** @jsxImportSource react */
import { Button, Callout, ConfirmDialog, CopyButton, EmailInput, ErrorSummary, Field, FormSection, MultiSelect, PasswordInput, PasswordStrength, Select, showToast, SidePanel, Switch, TextInput, type FormError } from '@lozema/react';
import { resolveUrl, stringFormat, type ListResponse, type RetrieveResponse, type SaveResponse, type ServiceResponse } from '@serenity-is/corelib';
import { useEffect, useState } from 'react';
import { ask, Refusal, say } from '../../Shared/page.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';
import { accountChanges, isChanged, NEW_PERSON, sameRights, sameSet, type PageData, type Person, type PersonForm, type Role } from '../people.ts';
import { RoleChoice } from './RoleChoice.tsx';

interface RightsResponse extends ServiceResponse { Rights: Record<string, boolean> }

async function read(id: number): Promise<{ form: PersonForm; hasSecondStep: boolean }> {
  const [person, roles, warehouses, rights] = await Promise.all([
    ask<RetrieveResponse<Person>>('Administration/User/Retrieve', { EntityId: id }),
    ask<ListResponse<number>>('Administration/UserRole/List', { UserId: id }),
    ask<ListResponse<number>>('Administration/UserWarehouse/List', { UserId: id }),
    ask<RightsResponse>('Administration/UserPermission/List', { UserId: id }),
  ]);
  const { Username, DisplayName, Email, IsActive, HasSecondFactor } = person.Entity!;
  return {
    form: { Username, DisplayName, Email: Email ?? '', Password: '', IsActive: IsActive === 1, Roles: roles.Entities ?? [], Warehouses: warehouses.Entities ?? [], Rights: rights.Rights },
    hasSecondStep: HasSecondFactor === true,
  };
}

const text = (key: string) => say(`Site.People.${key}`);
const name = (field: string) => say(`Db.Administration.User.${field}`);
const copy = (field: string, value: string) => value ? <CopyButton value={value} label={stringFormat(text('Copy'), name(field))} /> : undefined;
const fieldId = (field: string) => `person-${field}`;

/** The account of one person, the roles, and the rights besides them. Without an id it adds a person. */
export default function PersonPanel({ page, roles, id, onClose, onSaved }: { page: PageData; roles: readonly Role[]; id: number | null; onClose: () => void; onSaved: () => void }) {
  const [saved, setSaved] = useState<{ id: number | null; form: PersonForm } | null>(id === null ? { id, form: NEW_PERSON } : null);
  const [form, setForm] = useState(NEW_PERSON);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const [hasSecondStep, setSecondStep] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const { withPassword, dialog } = usePasswordAgain();
  useEffect(() => {
    let isHere = true;
    if (id !== null) read(id).then(found => { if (isHere) { setSaved({ id, form: found.form }); setForm(found.form); setSecondStep(found.hasSecondStep); } }, (error: Error) => { if (isHere) setErrors([{ message: error.message }]); });
    return () => { isHere = false; };
  }, [id]);
  const isOwn = id === page.OwnId;
  const rules = page.PasswordRules.map(({ Text, Pattern }) => ({ text: Text, test: (password: string) => new RegExp(Pattern).test(password) }));
  const change = (part: Partial<PersonForm>) => setForm(now => ({ ...now, ...part }));
  const errorOf = (field: string) => errors.find(error => error.fieldId === fieldId(field))?.message;
  const fail = (found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); };

  /* Four services. What one of them saved is remembered, so trying again after a failure does not add the person twice. */
  const save = async () => {
    if (!saved) return;
    const missing = [
      form.DisplayName.trim() ? null : ['DisplayName', 'NameNeeded'],
      form.Username.trim() ? null : ['Username', 'UsernameNeeded'],
      saved.id === null && !form.Password ? ['Password', 'PasswordNeeded'] : null,
    ].filter(one => one !== null).map(([field, message]) => ({ fieldId: fieldId(field!), message: text(message!) }));
    if (missing.length) return fail(missing);
    setBusy(true);
    let { id: savedId, form: base } = saved;
    try {
      const account = accountChanges(base, form, savedId === null);
      if (account) {
        const answer = await withPassword(() => ask<SaveResponse>(`Administration/User/${savedId === null ? 'Create' : 'Update'}`, { ...(savedId === null ? {} : { EntityId: savedId }), Entity: account }));
        savedId ??= Number(answer.EntityId);
        base = { ...form, Password: '', IsActive: base.IsActive && savedId === null ? true : form.IsActive, Roles: base.Roles, Warehouses: base.Warehouses, Rights: base.Rights };
      }
      if (!sameSet(base.Roles, form.Roles)) {
        await withPassword(() => ask('Administration/UserRole/Update', { UserId: savedId, Roles: form.Roles }));
        base = { ...base, Roles: form.Roles };
      }
      if (!sameSet(base.Warehouses, form.Warehouses)) {
        await withPassword(() => ask('Administration/UserWarehouse/Update', { UserId: savedId, Warehouses: form.Warehouses }));
        base = { ...base, Warehouses: form.Warehouses };
      }
      if (!sameRights(base.Rights, form.Rights)) await withPassword(() => ask('Administration/UserPermission/Update', { UserId: savedId, Rights: form.Rights }));
      showToast(text('Saved'));
      onSaved();
      onClose();
    } catch (error) {
      setSaved({ id: savedId, form: base });
      if (savedId !== saved.id) { change({ Password: '' }); onSaved(); }
      const field = error instanceof Refusal && error.field && Object.hasOwn(NEW_PERSON, error.field) ? error.field : undefined;
      fail([{ message: (error as Error).message, ...(field ? { fieldId: fieldId(field) } : {}) }]);
      setBusy(false);
    }
  };

  const turnOff = async () => {
    await withPassword(() => ask('Administration/User/TurnOffSecondStep', { UserId: id }));
    setSecondStep(false);
    setAsking(false);
    showToast(text('SecondStepIsOff'));
    onSaved();
  };

  const isDirty = saved !== null && isChanged(saved.form, form);
  const setRight = (key: string, choice: string | null) => {
    const { [key]: _, ...rest } = form.Rights;
    change({ Rights: choice ? { ...rest, [key]: choice === 'given' } : rest });
  };
  return (
    <SidePanel open width="34rem" title={id === null ? text('AddPerson') : saved?.form.DisplayName ?? ''} dirty={isDirty} onClose={onClose}
      footer={<Button variant="main" busy={isBusy} disabled={!isDirty} onClick={save}>{text('Save')}</Button>}>
      <div className="host-fields">
        <ErrorSummary errors={errors} attempt={attempt} />
        {isOwn ? <Callout title={text('OwnAccount')} /> : null}
        {id === null ? null : <p><a className="lz-link" href={resolveUrl(`~/people/${id}/activity`)}>{say('Site.Activity.Title')}</a></p>}
        <FormSection title={text('Account')}>
          <Field id={fieldId('DisplayName')} label={name('DisplayName')} required error={errorOf('DisplayName')}><TextInput maxLength={100} value={form.DisplayName} onChange={DisplayName => change({ DisplayName })} /></Field>
          <Field id={fieldId('Username')} label={name('Username')} required error={errorOf('Username')}><TextInput dir="ltr" maxLength={100} autoComplete="off" autoCapitalize="off" spellCheck={false} value={form.Username} onChange={Username => change({ Username })} end={copy('Username', form.Username)} /></Field>
          <Field id={fieldId('Email')} label={name('Email')} error={errorOf('Email')}><EmailInput maxLength={100} autoComplete="off" value={form.Email} onChange={Email => change({ Email })} end={copy('Email', form.Email)} /></Field>
          {isOwn ? null : (
            <Field id={fieldId('Password')} label={text(saved?.id === null ? 'FirstPassword' : 'NewPassword')} required={saved?.id === null} hint={text(saved?.id === null ? 'PasswordHint' : 'NewPasswordHint')} error={errorOf('Password')}>
              <PasswordInput autoComplete="new-password" value={form.Password} onChange={Password => change({ Password })} />
              {saved?.id === null || form.Password ? <PasswordStrength value={form.Password} rules={rules} /> : null}
            </Field>
          )}
          {isOwn || saved?.id === null ? null : <Switch label={text('Active')} hint={text('ActiveHint')} checked={form.IsActive} onChange={IsActive => change({ IsActive })} />}
          {hasSecondStep && !isOwn ? <div className="lz-wide"><p>{text('SecondStepOn')}</p><Button onClick={() => setAsking(true)}>{text('TurnOffSecondStep')}</Button></div> : null}
        </FormSection>
        <RoleChoice disabled={isOwn} roles={roles} value={form.Roles} onChange={Roles => change({ Roles })} />
        <Field label={text('Warehouses')} hint={text('WarehousesHint')}>
          <MultiSelect disabled={isOwn} maxShown={6} items={Object.entries(page.Warehouses ?? {}).map(([value, label]) => ({ value, text: label }))} value={form.Warehouses.map(String)} onChange={chosen => change({ Warehouses: chosen.map(Number) })} />
        </Field>
        {isOwn ? null : (
          <FormSection title={text('OwnRights')} description={text('OwnRightsHelp')} collapsible defaultOpen={false}>
            {page.Groups.flatMap(group => Object.entries(group.Rights)).map(([key, label]) => (
              <Field key={key} label={label}><Select items={[{ value: 'given', text: text('Given') }, { value: 'refused', text: text('Refused') }]} placeholder={text('FromRoles')}
                value={key in form.Rights ? (form.Rights[key] ? 'given' : 'refused') : null} onChange={choice => setRight(key, choice)} /></Field>
            ))}
          </FormSection>
        )}
      </div>
      <ConfirmDialog open={isAsking} danger title={stringFormat(text('TurnOffQuestion'), saved?.form.DisplayName ?? '')} confirmText={text('TurnOffSecondStep')} cancelText={text('KeepSecondStep')} onCancel={() => setAsking(false)} onConfirm={turnOff}>
        {text('TurnOffMeaning')}
      </ConfirmDialog>
      {dialog}
    </SidePanel>
  );
}
