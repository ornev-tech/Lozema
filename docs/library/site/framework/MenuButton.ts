/* <div id="Actions"></div> */
import { Toolbar, notifyInfo } from '@serenity-is/corelib';

new Toolbar({
  element: '#Actions',
  tabStops: true,
  buttons: [{
    type: 'menu',
    title: 'تصدير' /* Export */,
    items: [
      { title: 'ملف Excel' /* Excel file */, onClick: () => notifyInfo('Excel') },
      { title: 'ملف CSV' /* CSV file */, onClick: () => notifyInfo('CSV') },
    ],
  }],
}).init();
