import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';

const ACCOUNTS = [
  { id: 'CUST-001', name: 'Alex Morgan', type: 'CUSTOMER', balanceCents: 95500, currency: 'USD' },
  { id: 'MER-001', name: 'Corner Coffee', type: 'MERCHANT', balanceCents: 4500, currency: 'USD' },
];

const TXNS = [
  {
    paymentId: '33333333-3333-4333-8333-333333333333',
    fromAccountId: 'CUST-001',
    toAccountId: 'MER-001',
    fromAccountName: 'Alex Morgan',
    toAccountName: 'Corner Coffee',
    amountCents: 4500,
    currency: 'USD',
    status: 'COMPLETED',
    reason: null,
    requestedAt: '2026-01-01T08:00:00.000Z',
    createdAt: '2026-01-01T08:00:01.000Z',
  },
];

// In-memory stand-in for the Postgres repository.
function fakeRepo() {
  const calls = { listTransactions: [] };
  return {
    calls,
    async ping() {},
    async getAccount(id) {
      return ACCOUNTS.find((a) => a.id === id) ?? null;
    },
    async listTransactions(accountId, opts) {
      calls.listTransactions.push({ accountId, ...opts });
      return TXNS.filter((t) => t.fromAccountId === accountId || t.toAccountId === accountId);
    },
  };
}

const get = (app, url) => app.inject({ method: 'GET', url });

describe('GET /accounts/:id/balance', () => {
  it('returns the balance', async () => {
    const res = await get(buildApp({ repo: fakeRepo() }), '/accounts/CUST-001/balance');

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), {
      accountId: 'CUST-001',
      name: 'Alex Morgan',
      balanceCents: 95500,
      currency: 'USD',
    });
  });
});

describe('GET /accounts/:id/transactions', () => {
  it('returns statement lines from the account point of view', async () => {
    const repo = fakeRepo();
    const res = await get(buildApp({ repo }), '/accounts/CUST-001/transactions');

    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.accountId, 'CUST-001');
    assert.equal(body.transactions.length, 1);
    assert.equal(body.transactions[0].direction, 'DEBIT');
    assert.equal(body.transactions[0].counterpartyName, 'Corner Coffee');
    assert.equal(body.transactions[0].amountCents, 4500);
    assert.deepEqual(repo.calls.listTransactions, [{ accountId: 'CUST-001', limit: 50 }]);
  });

  it('passes the limit through', async () => {
    const repo = fakeRepo();
    await get(buildApp({ repo }), '/accounts/MER-001/transactions?limit=5');
    assert.deepEqual(repo.calls.listTransactions, [{ accountId: 'MER-001', limit: 5 }]);
  });
});

describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await get(buildApp({ repo: fakeRepo() }), '/health');
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().status, 'ok');
  });
});
