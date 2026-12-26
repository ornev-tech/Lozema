/* <input id="TaxNumber"> */
import { MaskedEditor } from '@serenity-is/corelib';

const taxNumber = new MaskedEditor({ element: '#TaxNumber', mask: '999-999-999' });
taxNumber.value = '310-122-393';
