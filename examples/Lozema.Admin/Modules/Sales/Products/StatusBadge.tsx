/** @jsxImportSource react */
import { Badge } from '@lozema/react';
import { STATUS_LOOK, type PageData } from './products.ts';

export const StatusBadge = ({ page, status }: { page: Pick<PageData, 'Statuses'>; status: string }) => <Badge {...STATUS_LOOK[status]}>{page.Statuses[status] ?? status}</Badge>;
