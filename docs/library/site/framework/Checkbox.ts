/* <input id="Tracked" type="checkbox"> */
import { BooleanEditor } from '@serenity-is/corelib';

const tracked = new BooleanEditor({ element: '#Tracked' });
tracked.value = true;
