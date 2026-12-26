/* <input id="Warehouse"> */
import { ComboboxEditor, type ComboboxItem } from '@serenity-is/corelib';

/** The list has a search field by itself. A list from the server is a LookupEditor or a ServiceLookupEditor. */
class WarehouseEditor extends ComboboxEditor<object, ComboboxItem> {
  constructor(props: ConstructorParameters<typeof ComboboxEditor<object, ComboboxItem>>[0]) {
    super(props);
    this.items = [
      { id: '1', text: 'مستودع الرياض' /* Riyadh warehouse */ },
      { id: '2', text: 'مستودع جدة' /* Jeddah warehouse */ },
      { id: '3', text: 'مستودع الدمام' /* Dammam warehouse */ },
    ];
  }
}

const warehouse = new WarehouseEditor({ element: '#Warehouse' });
warehouse.value = '2';
