/* <input id="Price"> */
import { DecimalEditor } from '@serenity-is/corelib';

const price = new DecimalEditor({ element: '#Price', minValue: '0.00', maxValue: '999999.99' });
price.value = 1250.5;
