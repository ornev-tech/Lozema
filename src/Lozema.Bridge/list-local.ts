/* Lists and trees that have all their rows in the page, and search and sort them there. For pages that offer it: `import { holdRows, holdTree } from '@lozema/bridge/list-local'`. A file of its own. */
export { childrenOf, holdRows } from './rows/local.ts';
export type { Held, HeldRows } from './rows/local.ts';
export { holdTree } from './rows/local-tree.ts';
export type { HeldBranches, HeldTree } from './rows/local-tree.ts';
