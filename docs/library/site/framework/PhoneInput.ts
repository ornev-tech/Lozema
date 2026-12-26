/* <input id="Phone" type="tel" dir="ltr" autocomplete="tel"> */
import { StringEditor } from '@serenity-is/corelib';

/* One field for the whole number, with the code of the country. The React component has a list of countries too. */
const phone = new StringEditor({ element: '#Phone' });
phone.value = '+966 50 123 4567';
