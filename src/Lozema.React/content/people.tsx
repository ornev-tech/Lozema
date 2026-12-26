/** @jsxImportSource react */
import { initials } from '@lozema/core';
import { useState, type ReactNode } from 'react';
import { useTexts, type Tone } from '../index';
import { classes } from '../shared/styles';

export interface AvatarProps {
  /** A person or a company. Its first letters show when there is no picture, or when the picture cannot be loaded. */
  name: string;
  image?: string | undefined;
  size?: 'md' | 'lg' | undefined;
  /** A dot at the corner, such as for somebody who is online. The words are read out, and `Person` writes them too. */
  status?: { tone: Tone; text: string } | undefined;
  /** Set it when the name is not written beside it. */
  alone?: boolean | undefined;
}

export function Avatar({ name, image, size = 'md', status, alone = false }: AvatarProps) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <>
      <span className={classes('lz-avatar', size === 'lg' && 'lz-avatar-lg')} aria-hidden="true">
        {image && image !== failed ? <img src={image} alt="" onError={() => setFailed(image)} /> : initials(name)}
        {status ? <span className={`lz-dot lz-dot-${status.tone}`} /> : null}
      </span>
      {alone ? <span className="lz-sr">{status ? `${name}, ${status.text}` : name}</span> : null}
    </>
  );
}

export interface PersonProps extends Omit<AvatarProps, 'alone'> {
  /** Such as the role or the email address. */
  detail?: ReactNode;
  href?: string | undefined;
  /** The account does not exist any more: the name stays and leads nowhere. */
  gone?: boolean | undefined;
}

/** A name with its avatar. */
export function Person({ detail, href, gone = false, status, ...avatar }: PersonProps) {
  const texts = useTexts();
  const name = <bdi>{avatar.name}</bdi>;
  const under = gone ? texts.accountGone : detail;
  return (
    <span className="lz-person">
      <Avatar {...avatar} status={gone ? undefined : status} />
      <span>
        {href && !gone ? <a href={href}>{name}</a> : name}
        {under ? <span className="lz-muted">{under}</span> : null}
        {status && !gone ? <span className="lz-muted">{status.text}</span> : null}
      </span>
    </span>
  );
}
