/* <div id="Steps"></div> */
import { EntityGrid, GridUtils, type WidgetProps } from '@serenity-is/corelib';
import { RowSelectionModel } from '@serenity-is/sleekgrid';

interface Step { id?: number; code?: string; displayOrder?: number }

/** The rows of a list are dragged by their first column. Only the row that moved is sent. The server gives the others their new places when the row has a display order. */
class StepsGrid extends EntityGrid<Step> {
  protected override getIdProperty() { return 'id'; }
  protected override getService() { return 'Sales/Order'; }
  protected override getInitialTitle() { return 'خطوات الموافقة' /* Steps of the approval */; }
  protected override getButtons() { return []; }
  protected override usePager() { return false; }
  protected override createColumns() {
    return [
      { field: 'displayOrder', name: 'الترتيب' /* Order */, width: 80, behavior: 'selectAndMove' },
      { field: 'code', name: 'الخطوة' /* Step */, width: 200 },
    ];
  }

  constructor(props: WidgetProps<object>) {
    super(props);
    this.slickGrid.setSelectionModel(new RowSelectionModel());
    GridUtils.makeOrderableWithUpdateRequest<Step, number>(this, step => step.id!, step => step.displayOrder, 'Sales/Order/Update', (id, displayOrder) => ({ EntityId: id, Entity: { displayOrder } }));
  }
}

export const steps = new StepsGrid({ element: '#Steps' });
