/* <input id="Quantity"> */
import { IntegerEditor } from '@serenity-is/corelib';

const quantity = new IntegerEditor({ element: '#Quantity', minValue: 0, maxValue: 9999 });
quantity.value = 12;
