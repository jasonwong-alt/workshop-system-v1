// Use case (b): show balance and transaction history.
import {
  CUSTOMER_ID,
  alertBox,
  formatCents,
  formatDate,
  getBalance,
  getTransactions,
  showCustomerName,
} from './api.js';

const balanceEl = document.getElementById('balance');
const tbody = document.getElementById('transactions');
const errorEl = document.getElementById('error');
const refreshButton = document.getElementById('refresh');

function cell(text, className = '') {
  const td = document.createElement('td');
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function statusBadge(status, reason) {
  const td = document.createElement('td');
  const badge = document.createElement('span');
  badge.className = `badge ${status === 'COMPLETED' ? 'text-bg-success' : 'text-bg-danger'}`;
  badge.textContent = status;
  td.append(badge);
  if (reason) {
    const small = document.createElement('div');
    small.className = 'small text-body-secondary mt-1';
    small.textContent = reason.replaceAll('_', ' ').toLowerCase();
    td.append(small);
  }
  return td;
}

function renderTransactions(transactions) {
  if (transactions.length === 0) {
    const tr = document.createElement('tr');
    tr.append(cell('No transactions yet.', 'text-center text-body-secondary py-4'));
    tr.firstChild.colSpan = 4;
    tbody.replaceChildren(tr);
    return;
  }

  tbody.replaceChildren(
    ...transactions.map((t) => {
      const tr = document.createElement('tr');
      const sign = t.direction === 'DEBIT' ? '−' : '+';
      const amountClass =
        t.status !== 'COMPLETED'
          ? 'text-end text-body-secondary text-decoration-line-through'
          : t.direction === 'DEBIT'
            ? 'text-end'
            : 'text-end text-success';
      tr.append(
        cell(formatDate(t.processedAt)),
        cell(t.counterpartyName ?? t.counterpartyId),
        cell(`${sign}${formatCents(t.amountCents)}`, amountClass),
        statusBadge(t.status, t.reason),
      );
      return tr;
    }),
  );
}

async function load() {
  refreshButton.disabled = true;
  errorEl.replaceChildren();
  try {
    const [balance, transactions] = await Promise.all([
      getBalance(CUSTOMER_ID),
      getTransactions(CUSTOMER_ID),
    ]);
    balanceEl.textContent = formatCents(balance.balanceCents);
    renderTransactions(transactions);
  } catch (err) {
    errorEl.replaceChildren(alertBox('danger', `Could not load account: ${err.message}`));
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener('click', load);
showCustomerName();
load();
