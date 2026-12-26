/* <input id="PickupAt"> */
import { DateTimeEditor } from '@serenity-is/corelib';

const pickupAt = new DateTimeEditor({ element: '#PickupAt', intervalMinutes: 30 });
pickupAt.value = '2026-12-24T14:30:00';
