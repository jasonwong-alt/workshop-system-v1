-- Resets the PlayLah ledger to its starting state without recreating the
-- database: all transactions removed, balances back to the seed values.
--
-- Run from the repo root:
--   docker compose exec -T postgres psql -U playlah -d playlah < infra/reset.sql
-- or with psql on the host:
--   psql postgres://playlah:playlah@localhost:5432/playlah -f infra/reset.sql

\set ON_ERROR_STOP on

BEGIN;

-- Remove all transactions and restart the id counter at 1.
TRUNCATE TABLE transactions RESTART IDENTITY;

-- Restore the 5 demo accounts: customer $1,000.00, merchants $0.00.
-- (Inserts any that are missing; resets name, type and balance of the rest.)
INSERT INTO accounts (id, name, type, balance_cents, currency) VALUES
    ('CUST-001', 'Alex Morgan',    'CUSTOMER', 100000, 'USD'),
    ('MER-001',  'Corner Coffee',  'MERCHANT', 0,      'USD'),
    ('MER-002',  'Daily Deli',     'MERCHANT', 0,      'USD'),
    ('MER-003',  'Bookworm Books', 'MERCHANT', 0,      'USD'),
    ('MER-004',  'Gadget Hub',     'MERCHANT', 0,      'USD')
ON CONFLICT (id) DO UPDATE
    SET name          = EXCLUDED.name,
        type          = EXCLUDED.type,
        balance_cents = EXCLUDED.balance_cents,
        currency      = EXCLUDED.currency;

COMMIT;

-- Show the result.
SELECT id, name, type, to_char(balance_cents / 100.0, 'FM999,990.00') AS balance FROM accounts ORDER BY id;
SELECT count(*) AS transactions FROM transactions;
