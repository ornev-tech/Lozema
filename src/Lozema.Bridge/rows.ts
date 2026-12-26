/* For pages whose list needs more than rows and pages: `import { editCells } from '@lozema/bridge/rows'`. A file of its own, so that other pages do not carry it. */
export type { RowChange } from './rows/changes.ts';
export { editCells, type EditOptions, type RowProblem } from './rows/edit.ts';
export type { CellEdit } from './rows/editors.ts';
export { loadWhileScrolling } from './rows/endless.ts';
export type { List } from './rows/framework.ts';
export { adaptTree } from './rows/tree.ts';
