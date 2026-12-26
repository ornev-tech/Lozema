/** @jsxImportSource react */
import { useTexts } from '../shared/reader';
import { MenuButton, type MenuAction, type MenuEntry } from './Menu';

export interface RowActionsProps<Permission extends string = string> {
  /** Names the record in the label of the button, such as `order 11077`. */
  record: string;
  items: readonly (MenuEntry | (MenuAction & { permission?: Permission | undefined }))[];
  /** Leaves out what this person may not do. The server decides again when the action runs. */
  can?: ((permission: Permission) => boolean) | undefined;
}

/** The actions of one record. Using it does not open the row it stands in. */
export function RowActions<Permission extends string = string>({ record, items, can }: RowActionsProps<Permission>) {
  const texts = useTexts();
  const allowed = items.filter(item => typeof item !== 'object' || !('permission' in item) || !item.permission || !can || can(item.permission));
  /* A line or a title with nothing below it goes too. */
  const shown = allowed.filter((item, index) => typeof item === 'object' && 'text' in item ? true : index > 0 || typeof item === 'object' ? allowed.slice(index + 1).some(next => typeof next === 'object' && 'text' in next) : false);
  if (!shown.length) return null;
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- only keeps the events of the menu away from the row
    <span onClick={stop} onDoubleClick={stop} onKeyDown={stop}>
      <MenuButton label={texts.actionsFor.replace('#', record)} items={shown} icon="more" iconOnly variant="quiet" />
    </span>
  );
}
