/** @jsxImportSource react */
import { StatusDot } from '@lozema/react';
import { HoverCard } from '@lozema/react/advanced-records';
import { KeyValueList } from '@lozema/react/content';
import { resolveUrl, type RetrieveResponse } from '@serenity-is/corelib';
import type { Person } from '../Administration/people.ts';
import { ask, momentText, say } from '../Shared/page.tsx';

const field = (name: string) => say(`Db.Administration.User.${name}`);

/** Who the person is today. The entry keeps the name of that time. */
async function facts(id: number) {
  const { Entity } = await ask<RetrieveResponse<Person>>('Administration/User/Retrieve', { EntityId: id, IncludeColumns: ['RoleNames', 'LastSignIn'] });
  const person = Entity!;
  return (
    <KeyValueList items={[
      { label: field('DisplayName'), value: person.DisplayName },
      { label: field('RoleNames'), value: person.RoleNames?.split('\n').join(' · ') },
      { label: say('Site.People.Status'), value: person.IsActive === 1 ? <StatusDot tone="success">{say('Site.People.Active')}</StatusDot> : <StatusDot tone="neutral">{say('Site.People.Off')}</StatusDot> },
      { label: field('LastSignIn'), value: person.LastSignIn ? momentText(person.LastSignIn) : null, ltr: true },
    ]} />
  );
}

/** The name of a person in the log. It leads to the list of people, where the same facts stand. */
export const PersonLink = ({ id, username }: { id: number; username: string }) =>
  <HoverCard href={resolveUrl(`~/people?q=${encodeURIComponent(`Username="${username}"`)}`)} load={() => facts(id)}><bdi>{username}</bdi></HoverCard>;
