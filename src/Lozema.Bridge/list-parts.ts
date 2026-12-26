/* What a person can do with a list as a whole. For pages that offer it: `import { showCards } from '@lozema/bridge/list-parts'`. A file of its own, loaded when it is needed. */
export { cardsOf, type RowCards } from './rows/cards.ts';
export { arrangeColumns, arrangedColumns, widenColumn, type ArrangedColumn } from './rows/columns.ts';
export { openRows, type OpenRows, type RowDetail } from './rows/details.ts';
export { hearRowMenu, type RowPress } from './rows/menu.ts';
export { tellProblem } from './rows/problem.ts';
export { readInOrder } from './rows/order.ts';
export { shownRows, type ShownRows } from './rows/shown.ts';
export { showTotals, withTotals, type GroupTotal, type Totals } from './rows/totals.ts';
