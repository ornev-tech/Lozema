/* A few rows from data and columns, without the admin framework. A file of its own: `import { SimpleTable } from '@lozema/react/simple-table'`.
   The page also loads the styles: `lozema-simple-table.css`, or `@lozema/core/simple-table.css`. For thousands of rows use the data grid of `@lozema/bridge`. */
export { Pager, type PagerProps, type PageOf } from './Pager';
export { SimpleTable, type SimpleTableProps, type TableTotals, type TableView } from './SimpleTable';
export { sortRows, type TableColumn, type TableSort } from './sorting';
export type { TableDetails } from './RowDetails';
