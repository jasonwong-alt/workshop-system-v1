import Fastify from 'fastify';
import accountRoutes from './routes/accounts.js';
import healthRoutes from './routes/health.js';

/**
 * Builds the HTTP app. The repository is passed in, so tests can use a fake
 * one and never need a real Postgres.
 */
export function buildApp({ repo, logger = false }) {
  const app = Fastify({ logger });

  app.register(healthRoutes, { repo });
  app.register(accountRoutes, { repo });

  return app;
}
