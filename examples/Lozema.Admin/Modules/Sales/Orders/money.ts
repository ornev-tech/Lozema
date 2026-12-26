import type { Tone } from '@lozema/react';
import { cents, lineTotal, type Order } from './orders.ts';

/** For the page of an order and the list of refunds. */
export interface MoneyRights { MayRecordPayments: boolean; MayApproveRefunds: boolean; MayCompleteRefunds: boolean; Payments: Record<string, string>; RefundStatuses: Record<string, string> }

export interface MoneyEntry { Kind: string; Id: number; Time: string; Person?: string; Amount: number; Reason?: string; ReturnId?: number; Method?: string; Reference?: string }
export interface Payment { PaymentId: number; Method: string; Amount: number; PaidOn: string; Reference?: string; IsVoided: boolean }
export interface Refund {
  RefundId: number; Amount: number; Status: string; Reason?: string; RequestedDate: string; RequestedBy?: string; DecidedDate?: string; DecidedBy?: string; DecisionReason?: string;
  CompletedDate?: string; CompletedBy?: string; Method?: string; PaidOn?: string; Reference?: string;
  /** False when another person has to approve it, because this one asked for it. */
  MayDecide: boolean;
}
/** The server adds everything up. What each sum means stands in OrderMoney.cs. */
export interface Money {
  Original: number; Discount: number; Shipping: number; Cancelled: number; Returned: number; ShippingBack: number; Adjusted: number;
  Paid: number; Refunded: number; Requested: number; Approved: number; Outstanding: number; Unclaimed: number;
  /** The newest first. */
  History: MoneyEntry[]; Payments: Payment[]; Refunds: Refund[];
}
/** What a customer gets back for a cancellation or a return. `Refund` is the part of it that was paid already. */
export interface MoneyBack { Net: number; Discount: number; Tax: number; Shipping: number; Amount: number; Refund: number }
export const REFUND_TONES: Record<string, Tone> = { requested: 'warning', approved: 'info', refused: 'neutral', completed: 'success' };

/** What the total of an order is made of. */
export function sums(order: Order): { net: number; discount: number; tax: number; shipping: number; total: number } {
  const { Discount: discount = 0, Shipping: shipping = 0, Total: total, Lines = [] } = order;
  const net = Lines.reduce((sum, line) => sum + cents(lineTotal(line)), 0);
  return { net: net / 100, discount, tax: (cents(total) - net + cents(discount) - cents(shipping)) / 100, shipping, total };
}
