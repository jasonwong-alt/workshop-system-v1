import { MAX_AMOUNT_CENTS, buildPaymentRequestedEvent, validatePayment } from '../payment.js';

const createPaymentSchema = {
  body: {
    type: 'object',
    required: ['fromAccountId', 'toAccountId', 'amountCents'],
    additionalProperties: false,
    properties: {
      fromAccountId: { type: 'string', minLength: 1, maxLength: 50 },
      toAccountId: { type: 'string', minLength: 1, maxLength: 50 },
      amountCents: { type: 'integer', minimum: 1, maximum: MAX_AMOUNT_CENTS },
    },
  },
};

export default async function paymentRoutes(app, { producer, topic }) {
  // POST /payments -> validate, publish to Kafka, reply 202 Accepted.
  // The payment is NOT applied yet: the ledger service does that
  // asynchronously, so the client gets status PENDING.
  app.post('/payments', { schema: createPaymentSchema }, async (request, reply) => {
    const error = validatePayment(request.body);
    if (error) {
      return reply.code(400).send({ statusCode: 400, error: 'Bad Request', message: error });
    }

    const event = buildPaymentRequestedEvent(request.body);

    try {
      // Key = payer account, so all payments from one account land on the
      // same partition and are processed in order.
      await producer.publish(topic, event.fromAccountId, event);
    } catch (err) {
      request.log.error({ err, paymentId: event.paymentId }, 'failed to publish payment');
      return reply.code(503).send({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Could not accept the payment right now, please retry',
      });
    }

    request.log.info({ paymentId: event.paymentId }, 'payment accepted');
    return reply.code(202).send({ paymentId: event.paymentId, status: 'PENDING' });
  });
}
