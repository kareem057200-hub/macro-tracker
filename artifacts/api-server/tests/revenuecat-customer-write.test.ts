import assert from 'node:assert/strict';
import test from 'node:test';
import { customerWriter } from '../src/lib/revenuecat-customer-write';

test('without a separate credential customer writes use the managed connection', async () => {
  let calls = 0;
  const connector = { proxy: async (name: string, path: string, options: any) => {
    calls++;
    assert.equal(name, 'revenuecat');
    assert.equal(options.method, 'POST');
    assert.deepEqual(options.body, { id: 'test-user' });
    return new Response('{}', { status: 201 });
  } };
  const response = await customerWriter(connector, '')('/v2/projects/test/customers', { id: 'test-user' });
  assert.equal(response.status, 201);
  assert.equal(calls, 1);
});

test('scoped credential stays on the pinned provider origin with redirects disabled', async () => {
  const connector = { proxy: async () => { throw new Error('Unexpected proxy write'); } };
  let calls = 0;
  const fetcher: typeof fetch = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.revenuecat.com/v2/projects/test/customers/test-user/actions/grant_entitlement');
    assert.equal(new Headers(options?.headers).get('Authorization'), 'Bearer fixture-only');
    assert.equal(options?.redirect, 'error');
    assert.ok(options?.signal);
    assert.deepEqual(JSON.parse(String(options?.body)), { entitlement_id: 'test', expires_at: 123 });
    return new Response('{}', { status: 403 });
  };
  const write = customerWriter(connector, 'fixture-only', fetcher);
  assert.equal((await write('/v2/projects/test/customers/test-user/actions/grant_entitlement',
    { entitlement_id: 'test', expires_at: 123 })).status, 403);
  for (const path of ['https://example.com', '/v2/projects/test/customers?redirect=x',
    '/v2/projects/test/customers/test-user/actions/other']) {
    await assert.rejects(write(path, {}), /Unsupported/);
  }
  assert.equal(calls, 1);
});

test('ambiguous provider failures are not retried through another credential', async () => {
  let calls = 0;
  const connector = { proxy: async () => { throw new Error('Unexpected retry'); } };
  const write = customerWriter(connector, 'fixture-only', async () => {
    calls++;
    throw new Error('Disconnected');
  });
  await assert.rejects(write('/v2/projects/test/customers', {}), /Disconnected/);
  assert.equal(calls, 1);
});
