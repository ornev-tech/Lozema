import { arrangedColumns } from './columns.ts';
import { viewOf, type List } from './framework.ts';

export interface ShownRows {
  /** The visible columns, in their order. */
  columns: string[];
  /** The rows of this page, and where they begin among all results. */
  page: { skip: number; take: number; count: number };
  /** All results of the search and the filters. */
  total: number;
}
/** What a list shows at this moment, for an export of just that. */
export function shownRows(list: List): ShownRows {
  const { page = 1, rowsPerPage = 0, actualRowsPerPage, totalCount } = viewOf(list).getPagingInfo() as { page?: number; rowsPerPage?: number; actualRowsPerPage?: number; totalCount?: number | null };
  const take = actualRowsPerPage || rowsPerPage;
  const skip = (page - 1) * take;
  const total = totalCount ?? 0;
  return { columns: arrangedColumns(list).filter(one => one.isShown).map(one => one.id), page: { skip, take, count: Math.max(0, Math.min(take || total, total - skip)) }, total };
}
