/** @jsxImportSource react */
import { arrangeColumns, arrangedColumns, cardsOf, readInOrder, tellProblem, widenColumn } from '@lozema/bridge/list-parts';
import { ColumnChooser, ViewSwitch } from '@lozema/react/grid-panels';
import { GridRowSelectionMixin, type IDataGrid } from '@serenity-is/corelib';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

/** What these parts need of a `ListGrid`. */
export interface PanelsGrid extends IDataGrid {
  readonly domNode: HTMLElement;
  readonly slickGrid: unknown;
  readonly view: unknown;
  readonly isPhone: boolean;
  readonly wantsCards: boolean;
  keepCards: (isOn: boolean) => void;
  usualColumns: () => void;
  conditionOf: (field: string) => string;
  persistSettings: () => unknown;
}

/** The columns of a list, and whether its rows are a table or cards. Both are kept for the person. `title` is the field that heads a card. On a phone a list is made of cards already. It also says when the list could not be loaded. `isHidden` while the list has no room for its columns. */
export function ListLook({ grid, title, isHidden = false }: { grid: PanelsGrid; title: string; isHidden?: boolean }) {
  const [columns, setColumns] = useState(() => arrangedColumns(grid));
  const [hasCards, setCards] = useState(grid.wantsCards);
  const cards = useRef<ReturnType<typeof cardsOf>>(null);
  const show = (isOn: boolean) => { (cards.current ??= cardsOf(grid, { title, selection: GridRowSelectionMixin.tryGetInstance(grid) })).show(isOn); };
  /* The cells are drawn by React too, which cannot happen in the middle of this drawing. */
  const start = useEffectEvent(() => { if (grid.wantsCards) queueMicrotask(() => show(true)); });
  useEffect(() => {
    tellProblem(grid);
    readInOrder(grid);
    start();
  }, [grid]);
  const drawn = () => { setColumns(arrangedColumns(grid)); cards.current?.draw(); };
  return grid.isPhone || isHidden ? null : (
    <>
      <ColumnChooser columns={columns} iconOnly canPin={!hasCards} onChange={next => { arrangeColumns(grid, next); drawn(); }} onUsual={() => { grid.usualColumns(); drawn(); }}
        onWidth={hasCards ? undefined : (id, step) => widenColumn(grid, id, step)} />
      <ViewSwitch value={hasCards ? 'cards' : 'table'} onChange={view => { const isOn = view === 'cards'; grid.keepCards(isOn); setCards(isOn); show(isOn); }} />
    </>
  );
}
