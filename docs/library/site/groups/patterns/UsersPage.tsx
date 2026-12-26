/** @jsxImportSource react */
/* oxlint-disable react/no-unstable-nested-components -- the cells of a table are functions that return a part of a row, not components */
import { matches } from '@lozema/core';
import { Badge, Button, Callout, CheckboxGroup, Dialog, EmailInput, EmptyState, ErrorSummary, Field, FilterBar, PageHeader, RelativeTime, Select, showToast, SidePanel, StatusDot, Switch, Tags, type FormError } from '@lozema/react';
import { Person } from '@lozema/react/content';
import { SimpleTable } from '@lozema/react/simple-table';
import { useState } from 'react';
import { PageState, type PatternProps } from './PageState';
import { allPeople, me, roles, type Employee, type RoleId } from './people';
import { useNumber, wait } from './words';

const roleIds = Object.keys(roles) as RoleId[];

export function UsersPage({ t, state = 'ready' }: PatternProps) {
  const number = useNumber();
  const [people, setPeople] = useState(allPeople);
  const [words, setWords] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [edited, setEdited] = useState<Employee | null>(null);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isSaving, setSaving] = useState(false);
  const [invited, setInvited] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | undefined>();
  const saved = people.find(({ id }) => id === edited?.id);
  const isDirty = JSON.stringify(saved) !== JSON.stringify(edited ?? undefined);
  const shown = people.filter(({ name, email, active }) => (!status || active === (status === 'active')) && matches(words, t(...name), email));

  const save = async () => {
    if (!edited) return;
    /* The server checks this too. Here it is said before anything is sent. */
    const isLastAdmin = edited.id === me && !people.some(({ id, roles: theirs, active }) => id !== me && active && theirs.includes('admin'));
    const found = isLastAdmin && (!edited.active || !edited.roles.includes('admin'))
      ? [{ fieldId: 'user-roles', message: t('أنت آخر مدير للنظام. أعطِ هذا الدور لشخص آخر أولًا', 'You are the last administrator. Give this role to somebody else first') }]
      : [];
    setErrors(found);
    setAttempt(attempt + 1);
    if (found.length) return;
    setSaving(true);
    await wait();
    setSaving(false);
    setPeople(people.map(one => (one.id === edited.id ? edited : one)));
    setEdited(null);
    showToast(t('حُفظ المستخدم', 'The user is saved'));
  };
  const invite = () => {
    if (!/^\S+@\S+\.\S+$/.test(invited ?? '')) return setProblem(t('اكتب عنوان بريد كاملًا', 'Write a whole mail address'));
    if (people.some(({ email }) => email === invited)) return setProblem(t('هذا العنوان مسجل بالفعل', 'This address is already registered'));
    setInvited(null);
    showToast(t('أُرسلت الدعوة', 'The invitation is sent'));
  };
  const open = (person: Employee) => { setErrors([]); setEdited(person); };
  const add = <Button variant="main" icon="plus" onClick={() => { setProblem(undefined); setInvited(''); }}>{t('دعوة مستخدم', 'Invite a user')}</Button>;
  return (
    <>
      <PageHeader title={t('المستخدمون', 'Users')} actions={state === 'denied' ? undefined : add} />
      <PageState t={t} state={state} empty={<EmptyState kind="noData" title={t('لا يوجد مستخدمون غيرك', 'Nobody but you yet')} action={add} />}>
        <div className="pattern">
          <FilterBar search={words} onSearch={setWords} placeholder={t('الاسم أو البريد', 'Name or mail')} count={status ? 1 : 0} onClear={() => { setWords(''); setStatus(null); }} result={`${t('عدد المستخدمين:', 'Users:')} ${number(shown.length)}`}>
            <Field label={t('الحالة', 'Status')}><Select value={status} onChange={setStatus} placeholder={t('الكل', 'All')} items={[{ value: 'active', text: t('نشط', 'Active') }, { value: 'off', text: t('موقوف', 'Turned off') }]} /></Field>
          </FilterBar>
          {shown.length ? (
            <SimpleTable label={t('المستخدمون', 'Users')} rows={shown} rowId={({ id }) => id} rowName={({ name }) => t(...name)} columns={[
              { id: 'name', title: t('الاسم', 'Name'), cell: person => <button type="button" className="pattern-open" aria-haspopup="dialog" onClick={() => open(person)}><Person name={t(...person.name)} /></button> },
              { id: 'email', title: t('البريد', 'Mail'), cell: ({ email }) => <bdi className="lz-ltr">{email}</bdi> },
              { id: 'roles', title: t('الأدوار', 'Roles'), cell: ({ roles: theirs }) => <Tags label={t('الأدوار', 'Roles')} items={theirs.map(id => ({ value: id, text: t(...roles[id]) }))} /> },
              { id: 'status', title: t('الحالة', 'Status'), cell: ({ active }) => <StatusDot tone={active ? 'success' : 'neutral'}>{active ? t('نشط', 'Active') : t('موقوف', 'Turned off')}</StatusDot> },
              { id: 'seen', title: t('آخر دخول', 'Last sign-in'), cell: ({ seen }) => (seen ? <RelativeTime value={seen} /> : <Badge>{t('لم يدخل بعد', 'Not yet')}</Badge>) },
            ]} />
          ) : <EmptyState kind="noResults" />}
        </div>
      </PageState>
      <SidePanel open={edited !== null} title={edited ? t(...edited.name) : ''} dirty={isDirty} onClose={() => setEdited(null)} footer={<Button variant="main" busy={isSaving} disabled={!isDirty} onClick={save}>{t('حفظ', 'Save')}</Button>}>
        {edited ? (
          <div className="pattern">
            <ErrorSummary errors={errors} attempt={attempt} />
            {edited.id === me ? <Callout title={t('هذا حسابك', 'This is your own account')} /> : null}
            <Field label={t('البريد', 'Mail')}><EmailInput readOnly value={edited.email} /></Field>
            <Field id="user-roles" label={t('الأدوار', 'Roles')} group error={errors[0]?.message}><CheckboxGroup value={edited.roles} onChange={chosen => setEdited({ ...edited, roles: chosen })} items={roleIds.map(value => ({ value, text: t(...roles[value]) }))} /></Field>
            <Switch label={t('الحساب نشط', 'The account is active')} hint={t('إيقاف الحساب ينهي جلساته ولا يحذف سجلاته', 'Turning it off ends its sessions and deletes no records')} checked={edited.active} onChange={active => setEdited({ ...edited, active })} />
          </div>
        ) : null}
      </SidePanel>
      <Dialog open={invited !== null} size="sm" title={t('دعوة مستخدم', 'Invite a user')} dirty={Boolean(invited)} onClose={() => setInvited(null)} onSubmit={invite} footer={<Button type="submit" variant="main">{t('إرسال الدعوة', 'Send the invitation')}</Button>}>
        <Field label={t('البريد', 'Mail')} required hint={t('يصل رابط يعمل لمدة يومين', 'A link arrives that works for two days')} error={problem}><EmailInput value={invited ?? ''} onChange={setInvited} /></Field>
      </Dialog>
    </>
  );
}
