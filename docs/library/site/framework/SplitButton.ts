/* <div id="Actions"></div> */
import { Toolbar, notifyInfo } from '@serenity-is/corelib';

new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [{
    type: 'split',
    title: 'حفظ' /* Save */,
    kind: 'primary',
    onClick: () => notifyInfo('حفظ' /* Save */),
    items: [{ title: 'حفظ وإضافة آخر' /* Save and add another */, onClick: () => notifyInfo('حفظ وإضافة آخر' /* Save and add another */) }],
  }],
}).init();
