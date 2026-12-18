export default async function healthRoutes(app, { repo }) {
  // Healthy only if the database answers.
  app.get('/health', async (request, reply) => {
    try {
      await repo.ping();
      return { status: 'ok', service: 'playlah-ledger-service' };
    } catch (err) {
      request.log.warn({ err }, 'health check failed');
      return reply.code(503).send({ status: 'unavailable', service: 'playlah-ledger-service' });
    }
  });
}
