/* The part of the framework's grid that the adapter uses. Only public members, so that a new version of the grid does not break it. */

interface GridEvent<TArgs> {
  subscribe(handler: (e: unknown, args: TArgs) => void): void;
}

export interface GridColumn {
  id?: string;
  sortable?: boolean;
}

export interface GridView {
  getPagingInfo?(): { rowsPerPage?: number; actualRowsPerPage?: number; page?: number; totalCount?: number | null };
  getGrouping?(): unknown[] | null;
  setItems?(items: unknown[], idProperty?: string | boolean): void;
}

/** The part of the framework's list view that makes groups. */
export interface GroupView<Row> {
  getGroupItemMetadataProvider(): object;
  setGrouping(groups: { getter: string; format: (context: { item: { value: unknown; rows?: Row[]; groups?: unknown[] | null } }) => Node | string }[]): void;
}

export interface Grid {
  registerPlugin(plugin: object): void;
  getContainerNode(): HTMLElement;
  getCanvases(): ArrayLike<HTMLElement>;
  getColumns(): GridColumn[];
  getData(): GridView | unknown[];
  getDataLength(): number;
  getOptions(): { enableCellNavigation?: boolean | 'row'; multiSelect?: boolean; rowHeight?: number; autoHeight?: boolean; showFooterRow?: boolean };
  setOptions(options: { rowHeight?: number; forceSyncScrolling?: boolean }): void;
  getSelectionModel(): unknown;
  getSelectedRows(): number[];
  getSortColumns(): { columnId?: string; sortAsc?: boolean }[];
  getCellNode(row: number, cell: number): HTMLElement | null;
  getActiveCellNode(): HTMLElement | null;
  setActiveCell(row: number, cell: number): void;
  invalidate(): void;
  render(): void;
  resizeCanvas(): void;
  updateRowCount(): void;
  readonly onActiveCellChanged: GridEvent<unknown>;
  readonly onSelectedRowsChanged: GridEvent<unknown>;
  readonly onBeforeDestroy: GridEvent<unknown>;
}

/** The class of the grid, which tells about every grid that is created. */
export interface GridClass {
  readonly onAfterInit: GridEvent<{ grid: Grid }>;
}
