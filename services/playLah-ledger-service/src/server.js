// Entry point: wire real dependencies, start the HTTP API and the Kafka
// consumer, shut down cleanly.
import pg from 'pg';
import { buildApp } from './app.js';
import { config } from './config.js';
import { createMessageHandler, startConsumer } from './consumer.js';
import { createRepository } from './repository.js';

const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
const repo = createRepository(pool);

const app = buildApp({ repo, logger: { level: config.logLevel } });
await app.listen({ port: config.port, host: config.host });

const consumer = await startConsumer({
  brokers: config.kafkaBrokers,
  clientId: config.serviceName,
  groupId: config.consumerGroupId,
  topic: config.paymentsTopic,
  handleMessage: createMessageHandler({ repo, logger: app.log.child({ component: 'consumer' }) }),
});
app.log.info({ topic: config.paymentsTopic, groupId: config.consumerGroupId }, 'consumer started');

// `docker stop` sends SIGTERM: stop consuming, finish HTTP requests, close DB.
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  try {
    await consumer.disconnect();
    await app.close();
    await pool.end();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, 'error during shutdown');
    process.exit(1);
  }
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
