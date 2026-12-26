/** @jsxImportSource react */
import { formatCount, formatNumber } from '@lozema/core';
import { Avatar, Person, type PersonProps } from '../content/content';
import { PopoverButton, useReader } from '../index';
import { classes } from '../shared/styles';
import { others, useWords } from './words';

export interface GroupPerson extends Pick<PersonProps, 'name' | 'image' | 'detail' | 'href' | 'status'> {
  id: string;
}

export interface AvatarGroupProps {
  /** Who they are together, such as "Assigned to". */
  label: string;
  people: readonly GroupPerson[];
  /** How many pictures show. The others become one number. */
  max?: number | undefined;
  size?: 'md' | 'lg' | undefined;
}

/** Several people in little room. A press shows all of them with their names. */
export function AvatarGroup({ label, people, max = 4, size = 'md' }: AvatarGroupProps) {
  const reader = useReader();
  const words = useWords();
  if (!people.length) return <span className="lz-muted">{words.nobody}</span>;
  /* A number that stands for one person would take the place of that person. */
  const shown = people.length > max ? people.slice(0, Math.max(1, max - 1)) : people;
  const rest = people.length - shown.length;
  const list = new Intl.ListFormat(reader.language, { type: 'conjunction' });
  const names = list.format([...shown.map(person => person.name), ...(rest ? [formatCount(rest, others, reader)] : [])]);
  return (
    <span className={classes('lz-avatars', size === 'lg' && 'lz-avatars-lg')}>
      {shown.map(person => <Avatar key={person.id} name={person.name} image={person.image} size={size} status={person.status} />)}
      {rest ? <span className={classes('lz-avatar', size === 'lg' && 'lz-avatar-lg')} aria-hidden="true"><bdi className="lz-num">{`\u200E+${formatNumber(rest, reader)}`}</bdi></span> : null}
      {/* Lies over the pictures: they are one target, large enough for a finger. */}
      <PopoverButton icon="users" iconOnly label={`${label}: ${names}`} heading={label}>
        <ul className="lz-avatars-all">
          {people.map(({ id, ...person }) => <li key={id}><Person {...person} /></li>)}
        </ul>
      </PopoverButton>
    </span>
  );
}
