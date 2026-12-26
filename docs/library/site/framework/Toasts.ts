/* Needs no element. */
import { notifyError, notifySuccess } from '@serenity-is/corelib';

notifySuccess('حُفظ المنتج' /* The product is saved */);
notifyError('لم يُرسل الطلب. تحقق من الاتصال.' /* The order was not sent. Check the connection. */, undefined, { timeOut: 0, closeButton: true });
