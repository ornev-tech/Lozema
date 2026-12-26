/* Needs no element. */
import { confirmDialog, notifySuccess } from '@serenity-is/corelib';

confirmDialog('هل تريد حذف المنتج؟ لا يمكن التراجع.' /* Delete the product? This cannot be undone. */, () => {
  notifySuccess('حُذف المنتج' /* The product is deleted */);
});
