/* <div id="Actions"></div> */
import { Toolbar, notifyInfo } from '@serenity-is/corelib';

new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [{ type: 'toggle', title: 'المتأخر فقط' /* Only late ones */, pressed: true, onToggle: late => notifyInfo(String(late)) }],
}).init();
