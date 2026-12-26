/** @jsxImportSource react */
import { Badge, useReader } from '../index';
import type { Statuses } from './statuses';

export interface StatusMarkProps {
  /** From `defineStatuses`. */
  statuses: Statuses;
  /** What the server stores. A value that is not in the list stands as it is. */
  value: string;
}

/** The state of a record, with the name, tone and icon that its module gave it. */
export function StatusMark({ statuses, value }: StatusMarkProps) {
  const { language } = useReader();
  const { tone, icon } = statuses.find(value) ?? {};
  return <Badge tone={tone} icon={icon}>{statuses.nameOf(value, language)}</Badge>;
}
