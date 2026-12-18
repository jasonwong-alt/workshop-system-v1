// Entry point: wire real dependencies, start listening, shut down cleanly.
import { buildApp } from './app.js';
import { config } from './config.js';
import { createProducer } from './kafka.js';

const producer = await createProducer({
  brokers: config.kafkaBrokers,
  clientId: config.serviceName,
});

const app = buildApp({
  producer,
  topic: config.paymentsTopic,
  logger: { level: config.logLevel },
});

await app.listen({ port: config.port, host: config.host });

// `docker stop` sends SIGTERM: finish in-flight requests, then disconnect.
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  try {
    await app.close();
    await producer.disconnect();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, 'error during shutdown');
    process.exit(1);
  }
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
