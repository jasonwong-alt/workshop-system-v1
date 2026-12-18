# PlayLah workshop system

A small payment system built from three Node.js services, Kafka and PostgreSQL.
It's for a workshop, not for production.

```
                    POST /payments
 playLah-ui ───────────────────────────► playLah-payment-service
     │         GET /merchants                  │
     │                                         │ produce PaymentRequested
     │                                         ▼
     │                                Kafka topic: payments
     │                                         │  (3-node KRaft cluster)
     │                                         │ consume
     │   GET /accounts/:id/balance             ▼
     └──────────────────────────────► playLah-ledger-service ───► PostgreSQL
         GET /accounts/:id/transactions      (writes + read API)
```

The UI is served by nginx, which forwards `/api/payment/*` and `/api/ledger/*` to the two services.

| Service | What it does | Port |
|---|---|---|
| `playLah-ui` | Pay a merchant; view balance and history | 8080 |
| `playLah-payment-service` | Lists merchants; validates a payment, publishes it to Kafka, returns `202 PENDING` | 3001 |
| `playLah-ledger-service` | Consumes payments, applies them to Postgres, serves balances and history | 3002 |
| Kafka UI | Browse topics and messages | 8081 |
| PostgreSQL | `playlah` / `playlah`, database `playlah` | 5432 |
| Kafka brokers (host access) | `localhost:19092`, `:29092`, `:39092` | |

## Prerequisites

- **Docker Desktop** (or Docker Engine) with Compose v2. Give Docker **at least 4–6 GB of RAM** (Docker Desktop → Settings → Resources): the three Kafka brokers need it.
- **Node 22** (see `.nvmrc`), only if you want to run the unit tests or a service outside Docker.

## Run everything

You don't need to build images separately: `--build` builds the three service images, then everything starts.

```bash
git clone https://github.com/jasonwong-alt/workshop-system-v1.git
cd workshop-system-v1

docker compose up --build -d --wait
```

- `--build` builds the payment-service, ledger-service and UI images.
- `-d` runs everything in the background.
- `--wait` returns once every container is healthy. The first run takes a few minutes while images download.

Then open:

- App: http://localhost:8080
- Kafka UI: http://localhost:8081

Useful commands:

```bash
docker compose ps                       # status of every container
docker compose logs -f ledger-service   # watch payments being processed
docker compose down                     # stop (keeps the database)
docker compose down -v                  # stop and wipe everything (fresh seed data)
```

### Troubleshooting

- **Port already in use.** The stack uses ports 8080, 8081, 3001, 3002, 5432, 19092, 29092 and 39092. Stop whatever is using the port, or change the left-hand number in `docker-compose.yml` (e.g. `"5433:5432"`).
- **Containers never become healthy.** Usually Docker doesn't have enough memory. Check `docker compose logs kafka-1`.
- **Apple Silicon (ARM) Macs.** All images support ARM, and the Kafka client library downloads a matching native build. This has only been tested on x86 Linux so far.

## Run a service on your machine (for development)

Requires Node 22 (`.nvmrc`). Start the infrastructure in Docker, then run the service with auto-reload:

```bash
docker compose up -d --wait postgres kafka-init     # Kafka + Postgres only
docker compose stop ledger-service                  # if it was running in Docker

cd services/playLah-ledger-service
npm install
npm run dev          # node --watch, reads .env if present (see .env.example)
```

Defaults in `src/config.js` already point at `localhost`, so a `.env` file is optional.

## Tests

The backend services have unit tests that use Node's built-in test runner. They don't need Kafka or Postgres, because Kafka and the database are replaced with fakes.

```bash
cd services/playLah-payment-service && npm install && npm test
cd ../playLah-ledger-service        && npm install && npm test
```

The UI has no tests.

## access postgreSQL container

Make sure you have either a cli `psql` or a UI tool
```bash
psql postgres://playlah:playlah@localhost:5432/playlah
```

Running some schema checks could be
```sql
#> select 
  table_name, column_name, data_type, 
  is_nullable, column_default 
from information_schema.columns 
where 
  table_name in ('accounts', 'transactions') 
order by table_name;


  table_name  |   column_name   |        data_type         | is_nullable |              column_default              
--------------+-----------------+--------------------------+-------------+------------------------------------------
 accounts     | id              | text                     | NO          | 
 accounts     | name            | text                     | NO          | 
 accounts     | type            | text                     | NO          | 
 accounts     | balance_cents   | bigint                   | NO          | 0
 accounts     | currency        | character                | NO          | 'USD'::bpchar
 transactions | id              | bigint                   | NO          | nextval('transactions_id_seq'::regclass)
 transactions | payment_id      | uuid                     | NO          | 
 transactions | from_account_id | text                     | NO          | 
 transactions | to_account_id   | text                     | NO          | 
 transactions | amount_cents    | bigint                   | NO          | 
 transactions | currency        | character                | NO          | 
 transactions | status          | text                     | NO          | 
 transactions | reason          | text                     | YES         | 
 transactions | requested_at    | timestamp with time zone | NO          | 
 transactions | created_at      | timestamp with time zone | NO          | now()

```

### Reset the ledger data

`infra/reset.sql` deletes all transactions and puts the balances back to the starting values (customer $1,000.00, merchants $0.00). Everything keeps running; no restart needed. Run it from the repo root:

```bash
docker compose exec -T postgres psql -U playlah -d playlah < infra/reset.sql
# or, with psql on your machine:
psql postgres://playlah:playlah@localhost:5432/playlah -f infra/reset.sql
```

Pause payments first: payments still waiting in Kafka are applied after the reset.


## Repository layout

PS. subject to change overtime

```
docker-compose.yml           Kafka ×3, kafka-init, kafka-ui, postgres, the 3 services
infra/postgres/init.sql      schema + 5 demo accounts (runs on first start)
infra/reset.sql              delete all transactions, restore starting balances
services/
  playLah-payment-service/
    src/server.js            entry point: wiring + graceful shutdown
    src/app.js               buildApp({ producer }) – dependencies injected
    src/payment.js           pure business logic
    src/kafka.js             Kafka producer wrapper
    src/merchants.js         the 4 merchants customers can pay
    src/routes/              GET /merchants, POST /payments, GET /health
    test/
  playLah-ledger-service/
    src/server.js            entry point: HTTP API + Kafka consumer
    src/app.js               buildApp({ repo }) – dependencies injected
    src/ledger.js            pure rules: parse event, decide COMPLETED/REJECTED
    src/repository.js        all SQL
    src/consumer.js          Kafka message → ledger → repository
    src/routes/              /accounts/:id/…, /health
    test/
  playLah-ui/
    nginx.conf               static files + /api proxy (no CORS)
    public/                  index.html (pay), account.html (balance + history), js/
```

Each service has its own `package.json`, lockfile and `Dockerfile`, and builds on its own.

## Demo data

| Account | Name | Type | Starting balance |
|---|---|---|---|
| `CUST-001` | Alex Morgan | CUSTOMER | $1,000.00 |
| `MER-001` | Corner Coffee | MERCHANT | $0.00 |
| `MER-002` | Daily Deli | MERCHANT | $0.00 |
| `MER-003` | Bookworm Books | MERCHANT | $0.00 |
| `MER-004` | Gadget Hub | MERCHANT | $0.00 |

There's no login: the UI always acts as `CUST-001`.

## APIs

### Payment service

`GET /merchants` → `{ merchants: [{ id, name }] }`

`POST /payments`
```json
{ "fromAccountId": "CUST-001", "toAccountId": "MER-001", "amountCents": 1250 }
```
→ `202 { "paymentId": "…", "status": "PENDING" }`.
It returns `400` for invalid input or an unknown merchant, and `503` if Kafka can't take the message.

### Ledger service

| Request | Response |
|---|---|
| `GET /accounts/:id/balance` | `{ accountId, name, balanceCents, currency }` |
| `GET /accounts/:id/transactions?limit=50` | `{ accountId, transactions: [{ paymentId, direction, counterpartyId, counterpartyName, amountCents, currency, status, reason, requestedAt, processedAt }] }`, newest first |

Both services also expose `GET /health`.

## The event contract

Topic `payments`: 3 partitions, replication factor 3, `min.insync.replicas=2`.
Message key = `fromAccountId`, so each account's payments are processed in order.

```json
{
  "type": "PaymentRequested",
  "paymentId": "uuid",
  "fromAccountId": "CUST-001",
  "toAccountId": "MER-001",
  "amountCents": 1250,
  "currency": "USD",
  "requestedAt": "2026-01-01T08:00:00.000Z"
}
```

## Design choices worth discussing in the workshop

- **Money is integer cents.** Never use floats for money.
- **Asynchronous processing.** The payment service only says `PENDING`. The ledger decides `COMPLETED` or `REJECTED` (reasons: `INSUFFICIENT_FUNDS`, `UNKNOWN_ACCOUNT`, `NOT_A_MERCHANT`). Right after paying, the balance may not have changed yet: this is *eventual consistency*.
- **Durability.** The producer uses `acks=all` with `min.insync.replicas=2`, so payments keep flowing with one broker down. Try `docker compose stop kafka-2`.
- **Concurrency.** The ledger locks both account rows (`SELECT … FOR UPDATE`) inside one DB transaction, so two payments can't spend the same money.
- **Bad messages.** An event that can't be parsed is logged and skipped, because retrying it would never succeed. Database errors are retried.

## Experiments to try

```bash
# Kill a broker and keep paying
docker compose stop kafka-2

# Stop the ledger, make payments (they queue in Kafka), start it again
docker compose stop ledger-service
docker compose start ledger-service
```

