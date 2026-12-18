// Pure ledger rules: no Kafka, no database. Easy to unit test.

export const STATUS = Object.freeze({ COMPLETED: 'COMPLETED', REJECTED: 'REJECTED' });

export const REASON = Object.freeze({
  UNKNOWN_ACCOUNT: 'UNKNOWN_ACCOUNT',
  NOT_A_MERCHANT: 'NOT_A_MERCHANT',
  INSUFFICIENT_FUNDS: 'INSUFFICIENT_FUNDS',
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parses and validates a raw Kafka message value (JSON string).
 * Returns { ok: true, event } or { ok: false, error }.
 */
export function parsePaymentEvent(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'value is not valid JSON' };
  }
  if (data === null || typeof data !== 'object') {
    return { ok: false, error: 'value is not a JSON object' };
  }

  const { paymentId, fromAccountId, toAccountId, amountCents, currency, requestedAt } = data;

  if (typeof paymentId !== 'string' || !UUID_RE.test(paymentId)) {
    return { ok: false, error: 'paymentId must be a UUID' };
  }
  if (typeof fromAccountId !== 'string' || fromAccountId === '') {
    return { ok: false, error: 'fromAccountId is required' };
  }
  if (typeof toAccountId !== 'string' || toAccountId === '') {
    return { ok: false, error: 'toAccountId is required' };
  }
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { ok: false, error: 'amountCents must be a positive integer' };
  }
  if (typeof currency !== 'string' || currency.length !== 3) {
    return { ok: false, error: 'currency must be a 3-letter code' };
  }
  if (typeof requestedAt !== 'string' || Number.isNaN(Date.parse(requestedAt))) {
    return { ok: false, error: 'requestedAt must be an ISO timestamp' };
  }

  return {
    ok: true,
    event: { paymentId, fromAccountId, toAccountId, amountCents, currency, requestedAt },
  };
}

/**
 * Decides whether a payment can be applied.
 * `from` / `to` are account objects ({ id, type, balanceCents }) or null if not found.
 */
export function decide({ from, to, amountCents }) {
  if (!from || !to) {
    return { status: STATUS.REJECTED, reason: REASON.UNKNOWN_ACCOUNT };
  }
  if (to.type !== 'MERCHANT') {
    return { status: STATUS.REJECTED, reason: REASON.NOT_A_MERCHANT };
  }
  if (from.balanceCents < amountCents) {
    return { status: STATUS.REJECTED, reason: REASON.INSUFFICIENT_FUNDS };
  }
  return { status: STATUS.COMPLETED, reason: null };
}

/**
 * Turns a transaction row into a line of an account statement, seen from
 * `accountId`'s point of view: money going out is a DEBIT, coming in a CREDIT.
 */
export function toStatementLine(txn, accountId) {
  const isDebit = txn.fromAccountId === accountId;
  return {
    paymentId: txn.paymentId,
    direction: isDebit ? 'DEBIT' : 'CREDIT',
    counterpartyId: isDebit ? txn.toAccountId : txn.fromAccountId,
    counterpartyName: (isDebit ? txn.toAccountName : txn.fromAccountName) ?? null,
    amountCents: txn.amountCents,
    currency: txn.currency,
    status: txn.status,
    reason: txn.reason,
    requestedAt: txn.requestedAt,
    processedAt: txn.createdAt,
  };
}
