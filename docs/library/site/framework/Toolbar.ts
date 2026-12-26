/* <div id="Actions"></div> */
import { Toolbar } from '@serenity-is/corelib';

const actions = new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [
    { action: 'add', title: 'منتج جديد' /* New product */, kind: 'primary' },
    { action: 'export', title: 'تصدير' /* Export */, separator: true },
    { action: 'archive', title: 'أرشفة' /* Archive */, disabled: true },
  ],
}).init();

/* The page switches a button on and off by its action, for example when a row is chosen. */
actions.setActionDisabled('archive', false);
