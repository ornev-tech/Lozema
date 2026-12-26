/** @jsxImportSource react */
import { SegmentedControl } from '../index';
import { usePanelWords } from './panelWords';

export type ListView = 'table' | 'cards';
export interface ViewSwitchProps {
  value: ListView;
  /** The page keeps the choice for the next time. */
  onChange: (view: ListView) => void;
}

/** The same rows as a table or as cards. On a phone a list is made of cards anyway, so leave the switch out there. */
export function ViewSwitch({ value, onChange }: ViewSwitchProps) {
  const words = usePanelWords();
  return <SegmentedControl label={words.view} value={value} onChange={onChange} items={[{ value: 'table', text: words.table, icon: 'list', iconOnly: true }, { value: 'cards', text: words.cards, icon: 'cards', iconOnly: true }]} />;
}
