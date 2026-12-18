// All configuration comes from environment variables, so the same container
// image runs anywhere. Defaults suit running on the host next to `docker compose`.
export const config = {
  serviceName: 'playlah-ledger-service',
  port: Number(process.env.PORT ?? 3002),
  host: process.env.HOST ?? '0.0.0.0',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://playlah:playlah@localhost:5432/playlah',
  kafkaBrokers: (process.env.KAFKA_BROKERS ?? 'localhost:19092,localhost:29092,localhost:39092')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean),
  paymentsTopic: process.env.PAYMENTS_TOPIC ?? 'payments',
  consumerGroupId: process.env.CONSUMER_GROUP_ID ?? 'playlah-ledger',
};
