import ConfluentKafka from '@confluentinc/kafka-javascript';
import { parsePaymentEvent } from './ledger.js';

const { Kafka } = ConfluentKafka.KafkaJS;

const RETRY_DELAY_MS = 1000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Handles one Kafka message. Kept separate from Kafka itself so it can be
 * unit tested with a fake repository.
 *
 * - Invalid messages are logged and skipped (retrying would never succeed).
 * - Database errors are re-thrown, so Kafka delivers the message again later.
 */
export function createMessageHandler({ repo, logger, retryDelayMs = RETRY_DELAY_MS }) {
  return async function handleMessage(message) {
    const parsed = parsePaymentEvent(message.value?.toString() ?? '');
    if (!parsed.ok) {
      logger.warn(
        { partition: message.partition, offset: message.offset, error: parsed.error },
        'skipping invalid payment event',
      );
      return { skipped: true, error: parsed.error };
    }

    const { event } = parsed;
    try {
      const result = await repo.applyPayment(event);
      logger.info({ paymentId: event.paymentId, ...result }, 'payment processed');
      return result;
    } catch (err) {
      logger.error({ err, paymentId: event.paymentId }, 'failed to apply payment, will retry');
      await sleep(retryDelayMs); // avoid a tight retry loop while the DB is down
      throw err;
    }
  };
}

export async function startConsumer({ brokers, clientId, groupId, topic, handleMessage }) {
  const kafka = new Kafka({ kafkaJS: { clientId, brokers } });
  const consumer = kafka.consumer({
    kafkaJS: {
      groupId,
      fromBeginning: true, // a brand new consumer group processes all existing payments
    },
  });

  await consumer.connect();
  await consumer.subscribe({ topics: [topic] });
  // Offsets are committed only for messages whose handler finished without error.
  await consumer.run({ eachMessage: async ({ message }) => handleMessage(message) });

  return {
    async disconnect() {
      await consumer.disconnect();
    },
  };
}
