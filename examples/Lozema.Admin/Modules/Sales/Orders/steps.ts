import type { ServiceResponse } from '@serenity-is/corelib';
import { ask } from '../../Shared/page.tsx';
import type { OrderState } from './orders.ts';

/* A try that is repeated carries the same number, so the server does it once even when its first answer was lost. */
const requests = new Map<string, string>();
const requestFor = (key: string): string => { if (!requests.has(key)) requests.set(key, crypto.randomUUID()); return requests.get(key)!; };

/** The version says which state of the order was seen, so two people cannot both take the same step. What is taken is a step of the goods, or `money` for one of the money. */
export function takeStep(step: string, { OrderId, Version }: { OrderId: number; Version: number }, more: object = {}, of: 'goods' | 'money' = 'goods'): Promise<OrderState & ServiceResponse> {
  const { ReturnId = '', ShipmentId = '', RefundId = '', PaymentId = '' } = more as Record<string, unknown>;
  return ask(`Sales/${of === 'money' ? 'OrderMoney' : 'Order'}/${step}`, { RequestId: requestFor([step, OrderId, Version, ReturnId, ShipmentId, RefundId, PaymentId].join()), OrderId, Version, ...more });
}
export const readOrder = (id: number) => ask<OrderState & ServiceResponse>('Sales/Order/State', { OrderId: id });
