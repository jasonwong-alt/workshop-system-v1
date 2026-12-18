import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';

// A fake producer that records what was published instead of talking to Kafka.
function fakeProducer() {
  const published = [];
  return {
    published,
    async publish(topic, key, value) {
      published.push({ topic, key, value });
    },
  };
}

describe('POST /payments', () => {
  it('publishes the event keyed by payer and returns 202 PENDING', async () => {
    const producer = fakeProducer();
    const app = buildApp({ producer, topic: 'payments' });

    const res = await app.inject({
      method: 'POST',
      url: '/payments',
      payload: { fromAccountId: 'CUST-001', toAccountId: 'MER-001', amountCents: 450 },
    });

    assert.equal(res.statusCode, 202);
    const body = res.json();
    assert.equal(body.status, 'PENDING');
    assert.match(body.paymentId, /^[0-9a-f-]{36}$/);

    assert.equal(producer.published.length, 1);
    const [msg] = producer.published;
    assert.equal(msg.topic, 'payments');
    assert.equal(msg.key, 'CUST-001');
    assert.equal(msg.value.paymentId, body.paymentId);
    assert.equal(msg.value.toAccountId, 'MER-001');
    assert.equal(msg.value.amountCents, 450);
    assert.equal(msg.value.currency, 'USD');
  });
});

describe('GET /merchants', () => {
  it('lists the 4 merchants', async () => {
    const app = buildApp({ producer: fakeProducer(), topic: 'payments' });

    const res = await app.inject({ method: 'GET', url: '/merchants' });

    assert.equal(res.statusCode, 200);
    const { merchants } = res.json();
    assert.equal(merchants.length, 4);
    assert.deepEqual(merchants[0], { id: 'MER-001', name: 'Corner Coffee' });
  });
});

describe('GET /health', () => {
  it('returns ok', async () => {
    const app = buildApp({ producer: fakeProducer(), topic: 'payments' });

    const res = await app.inject({ method: 'GET', url: '/health' });

    assert.equal(res.statusCode, 200);
    assert.equal(res.json().status, 'ok');
  });
});
