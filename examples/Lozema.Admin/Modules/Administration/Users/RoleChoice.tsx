/** @jsxImportSource react */
import { Field, MultiSelect } from '@lozema/react';
import { say } from '../../Shared/page.tsx';
import type { Role } from '../people.ts';

/** The roles of a person, for the panel of a person and for an invitation. */
export const RoleChoice = ({ roles, value, disabled, onChange }: { roles: readonly Role[]; value: readonly number[]; disabled?: boolean; onChange: (chosen: number[]) => void }) => (
  <Field label={say('Db.Administration.User.RoleNames')} >
    <MultiSelect disabled={disabled} maxShown={6} items={roles.map(role => ({ value: String(role.RoleId), text: role.RoleName, also: role.RoleKey }))} value={value.map(String)} onChange={chosen => onChange(chosen.map(Number))} />
  </Field>
);
