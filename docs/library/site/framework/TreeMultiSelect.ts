/* <div id="Categories"></div> */
import { CheckTreeEditor, type CheckTreeItem } from '@serenity-is/corelib';

/** The framework has a tree of checkboxes. It stands open in the form and not in a list that opens. */
class CategoryTree extends CheckTreeEditor<CheckTreeItem<any>> {
  protected override getTreeItems() {
    return [
      { id: '1', text: 'أثاث' /* Furniture */ },
      { id: '2', parentId: '1', text: 'كراسي' /* Chairs */ },
      { id: '3', parentId: '1', text: 'مكاتب' /* Desks */ },
      { id: '4', text: 'إضاءة' /* Lamps */ },
    ];
  }
}

const categories = new CategoryTree({ element: '#Categories' });
categories.value = ['2'];
