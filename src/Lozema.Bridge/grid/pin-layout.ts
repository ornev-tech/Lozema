import { FooterRow, FrozenLayout, Header, HeaderRow, Viewport, type Column, type GridLayoutRefs, type LayoutHost } from '@serenity-is/sleekgrid';

/** The parts of a list with columns in place at its start and at its end. The grid knows both, but the layout that comes with it only makes the parts of the start. */
export class PinLayout extends FrozenLayout {
  supportPinnedEnd = true;

  override init(host: LayoutHost): void {
    super.init(host);
    const common = { band: 'end', refs: host.refs, signals: host.getSignals() } as const;
    host.getContainerNode().append(...[Header(common), HeaderRow(common), Viewport({ ...common, pane: 'top' }), Viewport({ ...common, pane: 'body' }), FooterRow(common)] as Node[]);
  }

  /** The pinned columns stand at the edges, in the order that they have among themselves. */
  override reorderViewColumns(columns: Column[], refs: GridLayoutRefs): Column[] {
    const [start, end] = [columns.filter(({ frozen }) => frozen && frozen !== 'end'), columns.filter(({ frozen }) => frozen === 'end')];
    refs.config.pinnedStartCols = start.length;
    refs.config.pinnedEndCols = end.length;
    return [...start, ...columns.filter(({ frozen }) => !frozen), ...end];
  }
}
