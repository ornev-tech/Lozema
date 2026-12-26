/* <section class="content"><div id="GridDiv"></div></section> */
import { DataGrid, gridPageInit, notifyInfo, pageInitDefaults, type DataGridOptions, type WidgetProps } from '@serenity-is/corelib';

class ProductList extends DataGrid<{ Id: number; Name: string }> {
  constructor(props: WidgetProps<DataGridOptions> = {}) { super(props); }
  protected override getColumns() { return [{ field: 'Name', name: 'المنتج' /* Product */, width: 300 }]; }
  protected override getIdProperty() { return 'Id'; }
  protected override getInitialTitle() { return 'المنتجات' /* Products */; }
  protected override getButtons() { return [{ action: 'add', title: 'منتج جديد' /* New product */, onClick: () => notifyInfo('منتج جديد' /* New product */) }]; }
}

/* Once for the application: the title of a list and its button "add" move into the header of the page. */
pageInitDefaults.pageHeader = true;

const list = gridPageInit(ProductList);
list.setSubtitle('128 منتجًا' /* 128 products */);
