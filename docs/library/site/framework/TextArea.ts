/* <textarea id="Notes"></textarea> */
import { TextAreaEditor } from '@serenity-is/corelib';

const notes = new TextAreaEditor({ element: '#Notes', rows: 4 });
notes.value = 'يُسلَّم بعد الظهر' /* Deliver in the afternoon */;
