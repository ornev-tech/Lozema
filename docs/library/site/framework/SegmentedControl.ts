/* <div id="Actions"></div> */
import { Toolbar, notifyInfo } from '@serenity-is/corelib';

new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [{
    type: 'segmented',
    hint: 'طريقة العرض' /* View */,
    value: 'list',
    onChange: view => notifyInfo(view),
    items: [{ value: 'list', title: 'قائمة' /* List */ }, { value: 'board', title: 'لوحة' /* Board */ }],
  }],
}).init();
