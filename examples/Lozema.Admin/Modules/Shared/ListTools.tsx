/** @jsxImportSource react */
import { ColumnFilter, GroupingBar, writeQuery, type GridField } from '@lozema/react/grid-tools';
import { useEffect, useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import type { Asked } from './conditions.ts';
import ViewsMenu from './ViewsMenu.tsx';
import { readTyped, toStored } from './words.ts';

/* The controls above a list that take conditions. A page loads them beside the list, so that the list does not wait. */
export { QueryBar } from '@lozema/react/grid-tools';
export { readTyped } from './words.ts';

export function ListViews({ fields, shown, tidy, ...more }: { fields: readonly GridField[] } & ComponentProps<typeof ViewsMenu>) {
  return <ViewsMenu shown={{ ...shown, address: toStored(shown.address, fields) }} tidy={address => toStored(tidy(address), fields)} {...more} />;
}

export function ListGroups({ columns, value, onChange }: { columns: readonly { id: string; title: string }[]; value: readonly string[]; onChange: (groups: string[]) => void }) {
  return <GroupingBar columns={[...columns]} value={value} max={2} canDrop={false} onChange={onChange} />;
}

/** Sorting, moving a column and the keys of the header belong to the framework. What happens in a filter stays there. */
const OWN = ['click', 'mousedown', 'touchstart', 'keydown'];
export interface ColumnFiltersProps {
  grid: { hearHeaders: (tell: (condition: string, header: HTMLElement) => void) => () => void };
  fields: readonly GridField[];
  asked: Asked;
  onChange: (part: { q: string; asked: Asked }) => void;
}
/** A filter in the header of each column of numbers, dates or choices. Text is found with the search field above, and a title needs the room. A filter writes the condition into the search field, where it can be read, changed and kept in a view. */
export function ColumnFilters({ grid, fields, asked: { text, filters }, onChange }: ColumnFiltersProps) {
  const [places, setPlaces] = useState<Readonly<Record<string, HTMLElement>>>({});
  useEffect(() => grid.hearHeaders((condition, header) => {
    const place = document.createElement('span');
    place.className = 'host-column-filter';
    for (const event of OWN) place.addEventListener(event, one => one.stopPropagation());
    header.append(place);
    setPlaces(now => ({ ...now, [condition]: place }));
  }), [grid]);
  return fields.filter(field => field.kind !== 'text').map(field => {
    const place = places[field.id];
    return place ? createPortal(
      <ColumnFilter field={field} value={filters.find(one => one.field === field.id) ?? null}
        onChange={next => onChange(readTyped(writeQuery({ text, filters: [...filters.filter(one => one.field !== field.id), ...(next ? [next] : [])] }, fields), fields))} />, place, field.id) : null;
  });
}
