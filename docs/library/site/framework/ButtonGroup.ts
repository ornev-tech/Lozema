/* <div id="Actions"></div> */
import { Toolbar, notifyInfo } from '@serenity-is/corelib';

/* Buttons without a separator stand together. A separator starts the next group. */
new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [
    { action: 'cut', title: 'قص' /* Cut */ },
    { action: 'copy', title: 'نسخ' /* Copy */, onClick: () => notifyInfo('نُسخ السطر' /* The line was copied */) },
    { action: 'print', title: 'طباعة' /* Print */, separator: true },
  ],
}).init();
