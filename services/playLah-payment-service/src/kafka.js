// Thin wrapper around the Kafka producer, so the rest of the code (and the
// tests) only depend on `publish(topic, key, value)` and `disconnect()`.
import ConfluentKafka from '@confluentinc/kafka-javascript';

const { Kafka } = ConfluentKafka.KafkaJS;

export async function createProducer({ brokers, clientId }) {
  const kafka = new Kafka({ kafkaJS: { clientId, brokers } });

  const producer = kafka.producer({
    kafkaJS: {
      acks: -1, // "all": wait until min.insync.replicas (2 of 3) have the message
    },
  });
  await producer.connect();

  return {
    async publish(topic, key, value) {
      await producer.send({
        topic,
        messages: [{ key, value: JSON.stringify(value) }],
      });
    },
    async disconnect() {
      await producer.disconnect();
    },
  };
}
