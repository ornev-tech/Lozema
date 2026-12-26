/* <div id="Orders"></div> */
import { EntityGrid } from '@serenity-is/corelib';

interface Order { id: number; code: string }

/** A list of the framework has a pager of its own. It asks the service for one page after the other. */
class OrdersGrid extends EntityGrid<Order> {
  protected override getIdProperty() { return 'id'; }
  protected override getService() { return 'Sales/Order'; }
  protected override getInitialTitle() { return 'الطلبات' /* Orders */; }
  protected override getButtons() { return []; }
  protected override createColumns() { return [{ field: 'code', name: 'الطلب' /* Order */, width: 200 }]; }
  protected override usePager() { return true; }
  protected override getViewOptions() { return { ...super.getViewOptions(), rowsPerPage: 25 }; }
  /* The sizes to choose from. */
  protected override getPagerOptions() { return { ...super.getPagerOptions(), rowsPerPageOptions: [25, 50, 100] }; }
}

export const orders = new OrdersGrid({ element: '#Orders' });
