/* <input id="Categories"> */
import { SelectEditor } from '@serenity-is/corelib';

const categories = new SelectEditor({
  element: '#Categories',
  multiple: true,
  items: [['chairs', 'كراسي' /* Chairs */], ['desks', 'مكاتب' /* Desks */], ['lamps', 'إضاءة' /* Lamps */]],
});
categories.values = ['chairs', 'lamps'];
