// Pure business logic: no Kafka, no HTTP. Easy to unit test.
import { randomUUID } from 'node:crypto';
import { isMerchant } from './merchants.js';

export const CURRENCY = 'USD';
export const MAX_AMOUNT_CENTS = 1_000_000; // $10,000.00 per payment

/**
 * Business rules that the JSON schema can't express.
 * Returns an error message, or null when the request is valid.
 */
export function validatePayment({ fromAccountId, toAccountId }) {
  if (fromAccountId === toAccountId) {
    return 'fromAccountId and toAccountId must be different';
  }
  if (!isMerchant(toAccountId)) {
    return `Unknown merchant: ${toAccountId}`;
  }
  return null;
}

/**
 * Builds the PaymentRequested event published to Kafka.
 * `now` and `newId` can be injected to make tests deterministic.
 */
export function buildPaymentRequestedEvent(
  { fromAccountId, toAccountId, amountCents },
  { now = () => new Date(), newId = randomUUID } = {},
) {
  return {
    type: 'PaymentRequested',
    paymentId: newId(),
    fromAccountId,
    toAccountId,
    amountCents,
    currency: CURRENCY,
    requestedAt: now().toISOString(),
  };
}
