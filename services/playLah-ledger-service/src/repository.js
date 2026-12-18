// All SQL lives here. Takes a pg Pool, returns plain JS objects (camelCase,
// amounts as numbers).
import { STATUS, decide } from './ledger.js';

// pg returns BIGINT as a string; our amounts are far below 2^53 so Number is safe.
const toAccount = (row) => ({
  id: row.id,
  name: row.name,
  type: row.type,
  balanceCents: Number(row.balance_cents),
  currency: row.currency,
});

const toTransaction = (row) => ({
  paymentId: row.payment_id,
  fromAccountId: row.from_account_id,
  toAccountId: row.to_account_id,
  fromAccountName: row.from_account_name,
  toAccountName: row.to_account_name,
  amountCents: Number(row.amount_cents),
  currency: row.currency,
  status: row.status,
  reason: row.reason,
  requestedAt: row.requested_at,
  createdAt: row.created_at,
});

export function createRepository(pool) {
  return {
    async ping() {
      await pool.query('SELECT 1');
    },


    async getAccount(id) {
      const { rows } = await pool.query(
        'SELECT id, name, type, balance_cents, currency FROM accounts WHERE id = $1',
        [id],
      );
      return rows[0] ? toAccount(rows[0]) : null;
    },

    async listTransactions(accountId, { limit = 50 } = {}) {
      const { rows } = await pool.query(
        `SELECT t.payment_id, t.from_account_id, t.to_account_id, t.amount_cents,
                t.currency, t.status, t.reason, t.requested_at, t.created_at,
                fa.name AS from_account_name, ta.name AS to_account_name
           FROM transactions t
           LEFT JOIN accounts fa ON fa.id = t.from_account_id
           LEFT JOIN accounts ta ON ta.id = t.to_account_id
          WHERE t.from_account_id = $1 OR t.to_account_id = $1
          ORDER BY t.created_at DESC, t.id DESC
          LIMIT $2`,
        [accountId, limit],
      );
      return rows.map(toTransaction);
    },

    /**
     * Applies one payment event in a single DB transaction: checks the rules,
     * moves the money and records the transaction.
     * Returns { status, reason }.
     */
    async applyPayment(event) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Lock both accounts (in id order, to avoid deadlocks) so concurrent
        // payments can't both spend the same balance.
        const { rows } = await client.query(
          `SELECT id, name, type, balance_cents, currency
             FROM accounts
            WHERE id = ANY($1::text[])
            ORDER BY id
              FOR UPDATE`,
          [[event.fromAccountId, event.toAccountId]],
        );
        const accounts = new Map(rows.map((r) => [r.id, toAccount(r)]));
        const from = accounts.get(event.fromAccountId) ?? null;
        const to = accounts.get(event.toAccountId) ?? null;

        const { status, reason } = decide({ from, to, amountCents: event.amountCents });

        if (status === STATUS.COMPLETED) {
          await client.query(
            'UPDATE accounts SET balance_cents = balance_cents - $2 WHERE id = $1',
            [from.id, event.amountCents],
          );
          await client.query(
            'UPDATE accounts SET balance_cents = balance_cents + $2 WHERE id = $1',
            [to.id, event.amountCents],
          );
        }

        await client.query(
          `INSERT INTO transactions
             (payment_id, from_account_id, to_account_id, amount_cents, currency,
              status, reason, requested_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            event.paymentId,
            event.fromAccountId,
            event.toAccountId,
            event.amountCents,
            event.currency,
            status,
            reason,
            event.requestedAt,
          ],
        );

        await client.query('COMMIT');
        return { status, reason };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
