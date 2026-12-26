/* <div id="Actions"></div> */
import { Toolbar, notifyInfo } from '@serenity-is/corelib';

new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [
    { title: 'منتج جديد' /* New product */, kind: 'primary', onClick: () => notifyInfo('منتج جديد' /* New product */) },
    { title: 'تحديث' /* Refresh */, disabled: true },
  ],
}).init();
