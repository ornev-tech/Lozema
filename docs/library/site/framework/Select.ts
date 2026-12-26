/* <input id="Status"> */
import { SelectEditor } from '@serenity-is/corelib';

const status = new SelectEditor({
  element: '#Status',
  items: [['active', 'متاح' /* Available */], ['paused', 'موقوف' /* Paused */], ['draft', 'مسودة' /* Draft */]],
});
status.value = 'active';
