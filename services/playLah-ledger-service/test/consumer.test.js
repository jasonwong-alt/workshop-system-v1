import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createMessageHandler } from '../src/consumer.js';

const silentLogger = { info() {}, warn() {}, error() {} };

const validEvent = {
  type: 'PaymentRequested',
  paymentId: '22222222-2222-4222-8222-222222222222',
  fromAccountId: 'CUST-001',
  toAccountId: 'MER-003',
  amountCents: 999,
  currency: 'USD',
  requestedAt: '2026-01-01T08:00:00.000Z',
};

describe('createMessageHandler', () => {
  it('applies a payment event to the ledger', async () => {
    const calls = [];
    const repo = {
      async applyPayment(event) {
        calls.push(event);
        return { status: 'COMPLETED', reason: null };
      },
    };
    const handle = createMessageHandler({ repo, logger: silentLogger });

    const result = await handle({
      partition: 0,
      offset: '7',
      key: Buffer.from('CUST-001'),
      value: Buffer.from(JSON.stringify(validEvent)),
    });

    assert.deepEqual(result, { status: 'COMPLETED', reason: null });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].paymentId, validEvent.paymentId);
    assert.equal(calls[0].toAccountId, 'MER-003');
    assert.equal(calls[0].amountCents, 999);
  });
});
