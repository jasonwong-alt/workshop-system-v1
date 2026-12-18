-- PlayLah ledger database: schema + demo data.
-- Runs automatically the first time the Postgres container starts with an
-- empty volume. To start over:  docker compose down -v && docker compose up

-- ---------------------------------------------------------------- accounts
CREATE TABLE accounts (
    id            TEXT        PRIMARY KEY,
    name          TEXT        NOT NULL,
    type          TEXT        NOT NULL CHECK (type IN ('CUSTOMER', 'MERCHANT')),
    balance_cents BIGINT      NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
    currency      CHAR(3)     NOT NULL DEFAULT 'USD'
);

-- ------------------------------------------------------------ transactions
-- One row per processed payment event, accepted or rejected.
-- No foreign keys on the account columns on purpose: a payment to an unknown
-- account is still recorded (as REJECTED / UNKNOWN_ACCOUNT).
CREATE TABLE transactions (
    id              BIGSERIAL   PRIMARY KEY,
    payment_id      UUID        NOT NULL,
    from_account_id TEXT        NOT NULL,
    to_account_id   TEXT        NOT NULL,
    amount_cents    BIGINT      NOT NULL CHECK (amount_cents > 0),
    currency        CHAR(3)     NOT NULL,
    status          TEXT        NOT NULL CHECK (status IN ('COMPLETED', 'REJECTED')),
    reason          TEXT,
    requested_at    TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX transactions_from_idx ON transactions (from_account_id, created_at DESC);
CREATE INDEX transactions_to_idx   ON transactions (to_account_id,   created_at DESC);

-- --------------------------------------------------------------- demo data
-- 1 customer with $1,000.00, 4 merchants starting at $0.00.
INSERT INTO accounts (id, name, type, balance_cents) VALUES
    ('CUST-001', 'Alex Morgan',    'CUSTOMER', 100000),
    ('MER-001',  'Corner Coffee',  'MERCHANT', 0),
    ('MER-002',  'Daily Deli',     'MERCHANT', 0),
    ('MER-003',  'Bookworm Books', 'MERCHANT', 0),
    ('MER-004',  'Gadget Hub',     'MERCHANT', 0);
