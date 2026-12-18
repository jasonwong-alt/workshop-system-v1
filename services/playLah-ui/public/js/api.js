// Small helpers shared by both pages.
// All calls go to the same origin; nginx forwards /api/* to the services.

// No login in this workshop: the UI always acts as the demo customer.
export const CUSTOMER_ID = 'CUST-001';

async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message = body?.message ?? `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body;
}

// ---- payment service
export async function getMerchants() {
  const { merchants } = await request('/api/payment/merchants');
  return merchants;
}

export function makePayment({ fromAccountId, toAccountId, amountCents }) {
  return request('/api/payment/payments', {
    method: 'POST',
    body: JSON.stringify({ fromAccountId, toAccountId, amountCents }),
  });
}

// ---- ledger service
export function getBalance(accountId) {
  return request(`/api/ledger/accounts/${encodeURIComponent(accountId)}/balance`);
}

export async function getTransactions(accountId) {
  const { transactions } = await request(
    `/api/ledger/accounts/${encodeURIComponent(accountId)}/transactions`,
  );
  return transactions;
}

// ---- formatting
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatCents = (cents) => money.format(cents / 100);

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

// Builds a Bootstrap alert element (text is set safely, never as HTML).
export function alertBox(type, text) {
  const div = document.createElement('div');
  div.className = `alert alert-${type}`;
  div.setAttribute('role', 'alert');
  div.textContent = text;
  return div;
}

export async function showCustomerName() {
  try {
    const { name } = await getBalance(CUSTOMER_ID);
    document.getElementById('customer-label').textContent = `Signed in as ${name}`;
  } catch {
    // non-essential
  }
}
