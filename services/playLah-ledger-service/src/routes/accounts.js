import { toStatementLine } from '../ledger.js';

const accountIdParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', minLength: 1, maxLength: 50 } },
};

const notFound = (reply, id) =>
  reply.code(404).send({ statusCode: 404, error: 'Not Found', message: `Account ${id} not found` });

export default async function accountRoutes(app, { repo }) {
  // GET /accounts/:id/balance
  app.get('/accounts/:id/balance', { schema: { params: accountIdParams } }, async (request, reply) => {
    const account = await repo.getAccount(request.params.id);
    if (!account) return notFound(reply, request.params.id);

    return {
      accountId: account.id,
      name: account.name,
      balanceCents: account.balanceCents,
      currency: account.currency,
    };
  });

  // GET /accounts/:id/transactions?limit=50  -> newest first
  app.get(
    '/accounts/:id/transactions',
    {
      schema: {
        params: accountIdParams,
        querystring: {
          type: 'object',
          properties: { limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 } },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const account = await repo.getAccount(id);
      if (!account) return notFound(reply, id);

      const transactions = await repo.listTransactions(id, { limit: request.query.limit });
      return {
        accountId: id,
        transactions: transactions.map((t) => toStatementLine(t, id)),
      };
    },
  );
}
