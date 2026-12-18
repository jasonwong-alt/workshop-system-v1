import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS, decide, parsePaymentEvent, toStatementLine } from '../src/ledger.js';

const validEvent = {
  type: 'PaymentRequested',
  paymentId: '11111111-1111-4111-8111-111111111111',
  fromAccountId: 'CUST-001',
  toAccountId: 'MER-001',
  amountCents: 450,
  currency: 'USD',
  requestedAt: '2026-01-01T08:00:00.000Z',
};

describe('parsePaymentEvent', () => {
  it('parses a valid event', () => {
    const result = parsePaymentEvent(JSON.stringify(validEvent));

    assert.equal(result.ok, true);
    assert.deepEqual(result.event, {
      paymentId: validEvent.paymentId,
      fromAccountId: 'CUST-001',
      toAccountId: 'MER-001',
      amountCents: 450,
      currency: 'USD',
      requestedAt: '2026-01-01T08:00:00.000Z',
    });
  });
});

describe('decide', () => {
  it('completes a payment from the customer to a merchant', () => {
    const customer = { id: 'CUST-001', type: 'CUSTOMER', balanceCents: 1000 };
    const merchant = { id: 'MER-001', type: 'MERCHANT', balanceCents: 0 };

    assert.deepEqual(decide({ from: customer, to: merchant, amountCents: 400 }), {
      status: STATUS.COMPLETED,
      reason: null,
    });
  });
});

describe('toStatementLine', () => {
  const txn = {
    paymentId: validEvent.paymentId,
    fromAccountId: 'CUST-001',
    toAccountId: 'MER-001',
    fromAccountName: 'Alex Morgan',
    toAccountName: 'Corner Coffee',
    amountCents: 450,
    currency: 'USD',
    status: 'COMPLETED',
    reason: null,
    requestedAt: '2026-01-01T08:00:00.000Z',
    createdAt: '2026-01-01T08:00:01.000Z',
  };

  it('is a DEBIT to the merchant from the payer side', () => {
    const line = toStatementLine(txn, 'CUST-001');
    assert.equal(line.direction, 'DEBIT');
    assert.equal(line.counterpartyId, 'MER-001');
    assert.equal(line.counterpartyName, 'Corner Coffee');
    assert.equal(line.amountCents, 450);
    assert.equal(line.processedAt, txn.createdAt);
  });

  it('is a CREDIT from the customer on the merchant side', () => {
    const line = toStatementLine(txn, 'MER-001');
    assert.equal(line.direction, 'CREDIT');
    assert.equal(line.counterpartyId, 'CUST-001');
    assert.equal(line.counterpartyName, 'Alex Morgan');
  });
});
