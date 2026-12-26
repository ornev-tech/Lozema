/** @jsxImportSource react */
import { Button, Callout, ConfirmDialog, CopyButton, EmailInput, ErrorSummary, Field, Select, showToast, SidePanel, TextInput, type FormError } from '@lozema/react';
import { stringFormat, type ListResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useState } from 'react';
import { ask, momentText, reader, Refusal, say } from '../../Shared/page.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';
import { isOpen, LETTERS, missingIn, STATES, type Invitation, type InvitationForm, type InvitationLink } from '../invitations.ts';
import type { Role } from '../people.ts';
import { RoleChoice } from '../Users/RoleChoice.tsx';

const text = (key: string) => say(`Site.Invitations.${key}`);
const name = (field: string) => say(`Db.Administration.Invitation.${field}`);
const fieldId = (field: string) => `invitation-${field}`;

/** The link is shown once, because the server keeps only its hash. */
function LinkReady({ link, email }: { link: InvitationLink; email: string }) {
  return (
    <>
      <Callout tone={link.MailIsOn ? 'success' : 'warning'} title={text('LinkReady')} announce>{stringFormat(text(link.MailIsOn ? 'LetterIsLeaving' : 'LetterCannotLeave'), email)}</Callout>
      <Field label={text('Link')} hint={text('LinkOnce')}><TextInput dir="ltr" readOnly value={link.Link} onChange={() => undefined} end={<CopyButton value={link.Link} label={text('Copy')} />} /></Field>
    </>
  );
}

/** Writes a new invitation, or shows one with what can still be done. */
export default function InvitationPanel({ invitation, onClose, onSaved }: { invitation: Invitation | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<InvitationForm>({ DisplayName: '', Email: '', Language: reader.language, Roles: [] });
  const [roles, setRoles] = useState<Role[]>([]);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const [link, setLink] = useState<InvitationLink | null>(null);
  const { withPassword, dialog } = usePasswordAgain();
  const isNew = invitation === null;
  const fail = useCallback((found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); }, []);
  useEffect(() => {
    let isHere = true;
    if (isNew) ask<ListResponse<Role>>('Administration/Role/List', { Sort: ['RoleName'] }).then(found => { if (isHere) setRoles(found.Entities ?? []); }, (error: Error) => { if (isHere) fail([{ message: error.message }]); });
    return () => { isHere = false; };
  }, [isNew, fail]);

  const change = (part: Partial<InvitationForm>) => setForm(now => ({ ...now, ...part }));
  const errorOf = (field: string) => errors.find(error => error.fieldId === fieldId(field))?.message;
  const run = async (step: () => Promise<void>) => {
    setBusy(true);
    try {
      await step();
      setErrors([]);
      onSaved();
    } catch (error) {
      const field = error instanceof Refusal && error.field && Object.hasOwn(form, error.field) ? error.field : undefined;
      fail([{ message: (error as Error).message, ...(field ? { fieldId: fieldId(field) } : {}) }]);
    } finally {
      setBusy(false);
    }
  };
  const create = () => {
    const missing = missingIn(form).map(one => ({ fieldId: fieldId(one.field), message: text(one.text) }));
    if (missing.length) return fail(missing);
    return run(async () => setLink(await withPassword(() => ask<InvitationLink>('Administration/Invitation/Create', { ...form, DisplayName: form.DisplayName.trim(), Email: form.Email.trim() }))));
  };
  const resend = () => run(async () => setLink(await withPassword(() => ask<InvitationLink>('Administration/Invitation/Resend', { InvitationId: invitation!.InvitationId }))));
  const withdraw = () => {
    setAsking(false);
    return run(async () => {
      await withPassword(() => ask('Administration/Invitation/Withdraw', { InvitationId: invitation!.InvitationId }));
      showToast(text('IsWithdrawn'));
      onClose();
    });
  };

  const isDirty = isNew && !link && (form.DisplayName !== '' || form.Email !== '' || form.Roles.length > 0);
  const footer = link ? <Button variant="main" onClick={onClose}>{text('Done')}</Button>
    : isNew ? <Button variant="main" busy={isBusy} onClick={create}>{text('Send')}</Button>
    : isOpen(invitation) ? <><Button variant="main" busy={isBusy} onClick={resend}>{text('Resend')}</Button><Button variant="danger" disabled={isBusy} onClick={() => setAsking(true)}>{text('Withdraw')}</Button></> : undefined;
  return (
    <SidePanel open width="34rem" title={isNew ? text('Invite') : invitation.DisplayName} dirty={isDirty} onClose={onClose} footer={footer}>
      <div className="host-fields">
        <ErrorSummary errors={errors} attempt={attempt} />
        {link ? <LinkReady link={link} email={invitation?.Email ?? form.Email.trim()} /> : isNew ? (
          <>
            <p>{text('InviteHelp')}</p>
            <Field id={fieldId('DisplayName')} label={name('DisplayName')} required error={errorOf('DisplayName')}><TextInput maxLength={100} autoComplete="off" value={form.DisplayName} onChange={DisplayName => change({ DisplayName })} /></Field>
            <Field id={fieldId('Email')} label={name('Email')} required error={errorOf('Email')}><EmailInput maxLength={100} autoComplete="off" value={form.Email} onChange={Email => change({ Email })} /></Field>
            <Field label={name('Language')}><Select items={[{ value: 'ar', text: text('Arabic') }, { value: 'en', text: text('English') }]} value={form.Language} onChange={language => change({ Language: language ?? 'ar' })} /></Field>
            <RoleChoice roles={roles} value={form.Roles} onChange={Roles => change({ Roles })} />
          </>
        ) : (
          <>
            <dl className="host-facts">
              <div><dt>{name('Email')}</dt><dd><bdi dir="ltr">{invitation.Email}</bdi></dd></div>
              <div><dt>{name('State')}</dt><dd>{text(STATES[invitation.State])}</dd></div>
              <div><dt>{name('RoleNames')}</dt><dd>{invitation.RoleNames ? <bdi>{invitation.RoleNames.replaceAll('\n', reader.language === 'ar' ? '، ' : ', ')}</bdi> : '—'}</dd></div>
              <div><dt>{name('ExpiresDate')}</dt><dd><span className="lz-num lz-ltr">{momentText(invitation.ExpiresDate)}</span></dd></div>
              <div><dt>{name('LetterState')}</dt><dd>{invitation.LetterState ? text(LETTERS[invitation.LetterState]) : '—'}</dd></div>
              <div><dt>{name('InvitedBy')}</dt><dd><bdi>{invitation.InvitedBy}</bdi></dd></div>
            </dl>
            {isOpen(invitation) ? <p>{text('ResendHelp')}</p> : null}
          </>
        )}
      </div>
      <ConfirmDialog open={isAsking} danger title={stringFormat(text('WithdrawQuestion'), invitation?.DisplayName ?? '')} confirmText={text('Withdraw')} cancelText={text('Keep')} onCancel={() => setAsking(false)} onConfirm={withdraw}>
        {text('WithdrawMeaning')}
      </ConfirmDialog>
      {dialog}
    </SidePanel>
  );
}
