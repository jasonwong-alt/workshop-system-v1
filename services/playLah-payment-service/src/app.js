import Fastify from 'fastify';
import healthRoutes from './routes/health.js';
import merchantRoutes from './routes/merchants.js';
import paymentRoutes from './routes/payments.js';

/**
 * Builds the HTTP app. Dependencies are passed in, so tests can use a fake
 * producer and never need a real Kafka cluster.
 */
export function buildApp({ producer, topic, logger = false }) {
  const app = Fastify({ logger });

  app.register(healthRoutes);
  app.register(merchantRoutes);
  app.register(paymentRoutes, { producer, topic });

  return app;
}
