/* What a saved view holds, read and written without a component: `import { readViewContent } from '@lozema/react/view-content'`.
   It is a small file of its own, because a page reads the first view before it draws its list. */
export { readViewContent, writeViewContent, type ReadView, type ReadViewOptions, type ViewColumn, type ViewContent } from './content';
