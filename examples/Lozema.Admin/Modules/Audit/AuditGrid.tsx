/** @jsxImportSource react */
import { formatLongDate, formatNumber, fromMoment } from '@lozema/core';
import type { Column } from '@serenity-is/sleekgrid';
import { fieldName, toRequest, type Entry, type Filters, type Names } from './entries.ts';
import { ActionBadge, EntryChange } from './EntryChange.tsx';
import { ListGrid, type ListLayout } from '@lozema/bridge/list-grid';
import { drawn, momentText, reader, say, zone } from '../Shared/page.tsx';

interface Options { names: Names; filters: Filters; layout?: ListLayout; onOpen: (entry: Entry) => void }

/** What ListExport.cs writes in place of a record. */
const WHOLE_LIST = '*';
const dayOf = (entry: Entry): string => fromMoment(entry.Time, zone).date;

/** The entries, newest first, under the day of the reader on which they happened. */
export class AuditGrid extends ListGrid<Entry, Filters, Options> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Audit.AuditGrid');

  protected override getIdProperty() { return 'AuditEntryId'; }
  protected override getService() { return 'Audit/AuditEntry'; }
  protected override getInitialTitle(): string { return say('Site.Audit.Title'); }
  protected override toRequest(filters: Filters) { return toRequest(filters, zone); }

  protected override phoneLines(): [string, string?][] { return [['Time', 'Action'], ['Username', 'RecordType'], ['RecordName']]; }

  protected override createColumns(): Column<Entry>[] {
    const { names, onOpen } = this.options;
    const title = (field: string) => say(`Db.Audit.AuditEntry.${field}`);
    /* The order is that of time: a heading for each day makes no sense in another one. */
    const columns: Column<Entry>[] = [
      { field: 'Time', name: title('Time'), width: 170, minWidth: 150, format: ({ item }) => {
        if (!item) return '';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open lz-num lz-ltr';
        open.setAttribute('aria-haspopup', 'dialog');
        open.textContent = momentText(item.Time);
        open.addEventListener('click', () => onOpen(item));
        return open;
      } },
      { field: 'Username', name: title('Username'), width: 150, minWidth: 100, format: ({ item }) => drawn(<bdi>{item?.Username ?? say('Site.Audit.Server')}</bdi>) },
      { field: 'Action', name: title('Action'), width: 170, minWidth: 130, format: ({ item }) => item ? drawn(<ActionBadge names={names} action={item.Action} />) : '' },
      { field: 'RecordType', name: title('RecordType'), width: 135, minWidth: 133, format: ({ item }) => names.Types[item?.RecordType ?? '']?.Name ?? item?.RecordType ?? '' },
      { field: 'RecordName', name: title('RecordName'), width: 190, minWidth: 120, format: ({ item }) => drawn(<bdi>{item?.RecordName ?? (item?.RecordId === WHOLE_LIST ? '' : item?.RecordId)}</bdi>) },
      { field: 'Changes', name: title('Changes'), width: 460, minWidth: 295, format: ({ item }) => {
        const [first, ...more] = item?.Changes ?? [];
        return item && first ? drawn(<span className="host-line"><span className="host-field">{fieldName(names, item.RecordType, first.Field)}</span><EntryChange names={names} entry={item} change={first} />{more.length ? <span className="host-more lz-num" dir="ltr">+{formatNumber(more.length, reader)}</span> : null}</span>) : '';
      } },
    ];
    return this.fit(columns.map(column => ({ ...column, sortable: false })));
  }

  protected override afterInit() {
    super.afterInit();
    /* A card says its day itself. */
    if (!this.isPhone) this.view.setGrouping?.([{ getter: dayOf, comparer: () => 0, displayTotalsRow: false, format: ({ item }) => formatLongDate(String(item?.value), reader) }]);
  }
}
