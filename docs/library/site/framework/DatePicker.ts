/* <input id="DueDate"> */
import { DateEditor } from '@serenity-is/corelib';

const dueDate = new DateEditor({ element: '#DueDate', minValue: '2026-01-01' });
dueDate.value = '2026-12-24';
