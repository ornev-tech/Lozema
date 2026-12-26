# Rules for order adjustments, refunds and messages to customers

Approved by the owner on 2026-12-23. The rules for stock came earlier the same day: a draft does nothing, a confirmed order reserves, a shipment takes from the stock, a delivery changes nothing, a cancellation releases what is not shipped, and a return comes back into stock only after receipt, inspection and approval.

This page says what must be true. Whether it is built stands in [IMPLEMENTATION-MATRIX.md](../IMPLEMENTATION-MATRIX.md).

## Refunds and order adjustments

- The original amount of an order never changes. Adjusted totals are calculated and shown apart from it.
- An order can be cancelled in part or as a whole, and returned in part or as a whole.
- Cancelling something unpaid lowers the outstanding balance. Cancelling something paid makes a request for a refund.
- A return needs receipt, inspection and approval.
- Damaged products go into quarantine and not into the stock that can be sold.
- The same thing is never refunded twice, and never more than was paid.
- Every financial adjustment stays in a complete history.
- A refund needs approval by a person with a financial right.
- Whether shipping is refunded is a setting.
- Discounts and taxes are calculated in proportion.
- Staging never carries out a real financial transaction.

## Messages to customers

Each can be switched on and off, with templates in Arabic and English:

- confirmation of an order
- cancellation, and cancellation of a part
- shipment, and shipment of a part
- delivery
- request for a return, its approval and its refusal
- approval of a refund, and its completion

They use the notices and the outbox for email that exist already. Interfaces for WhatsApp and SMS are prepared, without a service behind them. Staging never sends a message to a real customer.

## What the owner did not decide

Whoever builds a point that is not on this page chooses the most careful answer, makes it a setting where that is possible, and names it in the pull request and in [OWNER-BLOCKERS.md](../OWNER-BLOCKERS.md).
