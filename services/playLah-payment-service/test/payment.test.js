import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPaymentRequestedEvent, validatePayment } from '../src/payment.js';

describe('validatePayment', () => {
  it('accepts a payment from the customer to a merchant', () => {
    assert.equal(validatePayment({ fromAccountId: 'CUST-001', toAccountId: 'MER-001' }), null);
  });
});

describe('buildPaymentRequestedEvent', () => {
  it('builds the event with id, currency and timestamp', () => {
    const event = buildPaymentRequestedEvent(
      { fromAccountId: 'CUST-001', toAccountId: 'MER-002', amountCents: 1250 },
      {
        now: () => new Date('2026-01-01T08:00:00.000Z'),
        newId: () => '11111111-1111-4111-8111-111111111111',
      },
    );

    assert.deepEqual(event, {
      type: 'PaymentRequested',
      paymentId: '11111111-1111-4111-8111-111111111111',
      fromAccountId: 'CUST-001',
      toAccountId: 'MER-002',
      amountCents: 1250,
      currency: 'USD',
      requestedAt: '2026-01-01T08:00:00.000Z',
    });
  });

  it('generates a UUID payment id by default', () => {
    const event = buildPaymentRequestedEvent({
      fromAccountId: 'CUST-001',
      toAccountId: 'MER-001',
      amountCents: 100,
    });

    assert.match(event.paymentId, /^[0-9a-f-]{36}$/);
  });
});
