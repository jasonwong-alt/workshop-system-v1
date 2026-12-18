// Use case (a): pay a selected merchant.
import {
  CUSTOMER_ID,
  alertBox,
  formatCents,
  getBalance,
  getMerchants,
  makePayment,
  showCustomerName,
} from './api.js';

const form = document.getElementById('pay-form');
const merchantSelect = document.getElementById('merchant');
const amountInput = document.getElementById('amount');
const payButton = document.getElementById('pay-button');
const balanceEl = document.getElementById('balance');
const resultEl = document.getElementById('result');

function showResult(type, text, extra) {
  resultEl.replaceChildren(alertBox(type, text));
  if (extra) resultEl.firstChild.append(extra);
}

async function loadBalance() {
  try {
    const { balanceCents } = await getBalance(CUSTOMER_ID);
    balanceEl.textContent = formatCents(balanceCents);
  } catch {
    balanceEl.textContent = 'unavailable';
  }
}

async function loadMerchants() {
  try {
    const merchants = await getMerchants();
    merchantSelect.replaceChildren(
      new Option('Choose a merchant…', ''),
      ...merchants.map((m) => new Option(m.name, m.id)),
    );
    merchantSelect.disabled = false;
    payButton.disabled = false;
  } catch (err) {
    merchantSelect.replaceChildren(new Option('Could not load merchants', ''));
    showResult('danger', `Could not load merchants: ${err.message}`);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const toAccountId = merchantSelect.value;
  const amountCents = Math.round(Number.parseFloat(amountInput.value) * 100);

  if (!toAccountId) return showResult('warning', 'Please choose a merchant.');
  if (!Number.isInteger(amountCents) || amountCents < 1 || amountCents > 1_000_000) {
    return showResult('warning', 'Please enter an amount between $0.01 and $10,000.00.');
  }

  payButton.disabled = true;
  payButton.textContent = 'Paying…';
  try {
    const { paymentId } = await makePayment({ fromAccountId: CUSTOMER_ID, toAccountId, amountCents });

    const merchantName = merchantSelect.selectedOptions[0].textContent;
    const link = document.createElement('a');
    link.href = 'account.html';
    link.className = 'alert-link';
    link.textContent = 'View transaction history';

    const details = document.createElement('div');
    details.className = 'small mt-2';
    details.append(`Payment ID: ${paymentId}`, document.createElement('br'), link);

    showResult('success', `Payment of ${formatCents(amountCents)} to ${merchantName} submitted.`, details);
    form.reset();
    // The ledger applies the payment asynchronously; refresh the balance shortly after.
    setTimeout(loadBalance, 1500);
  } catch (err) {
    showResult('danger', `Payment failed: ${err.message}`);
  } finally {
    payButton.disabled = false;
    payButton.textContent = 'Pay';
  }
});

showCustomerName();
loadBalance();
loadMerchants();
