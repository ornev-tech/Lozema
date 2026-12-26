/* Needs no element. */
import { Dialog, notifySuccess, okDialogButton, cancelDialogButton } from '@serenity-is/corelib';

export const question = new Dialog({
  title: 'سبب الإلغاء' /* Reason for cancelling */,
  element: body => {
    const reason = body.appendChild(document.createElement('textarea'));
    reason.setAttribute('aria-label', 'السبب' /* Reason */);
  },
  buttons: [
    okDialogButton({ text: 'إلغاء الطلب' /* Cancel the order */, click: () => notifySuccess('أُلغي الطلب' /* The order is cancelled */) }),
    cancelDialogButton({ text: 'رجوع' /* Back */ }),
  ],
});
