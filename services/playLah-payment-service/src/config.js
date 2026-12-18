// All configuration comes from environment variables, so the same container
// image runs anywhere. Defaults suit running on the host next to `docker compose`.
export const config = {
  serviceName: 'playlah-payment-service',
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '0.0.0.0',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  kafkaBrokers: (process.env.KAFKA_BROKERS ?? 'localhost:19092,localhost:29092,localhost:39092')
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean),
  paymentsTopic: process.env.PAYMENTS_TOPIC ?? 'payments',
};
