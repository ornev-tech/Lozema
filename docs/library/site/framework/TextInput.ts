/* <input id="Name"> */
import { StringEditor } from '@serenity-is/corelib';

const name = new StringEditor({ element: '#Name' });
name.domNode.maxLength = 80;
name.value = 'كرسي مكتب' /* Office chair */;
