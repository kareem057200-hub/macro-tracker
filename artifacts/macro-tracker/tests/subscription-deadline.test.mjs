import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SubscriptionCheckTimeout, withSubscriptionDeadline } from '../lib/subscription-deadline.ts';
import { beginSubscriptionCheckout } from '../lib/subscription-checkout.ts';

test('live checkout sends the selected plan to purchase without opening a disabled test modal', async () => {
  const plan = { identifier: 'annual' };
  const purchases = [];
  await beginSubscriptionCheckout(plan, false,
    () => assert.fail('live checkout must not open test confirmation'),
    async selected => { purchases.push(selected); });
  assert.deepEqual(purchases, [plan]);
});

test('test checkout requires confirmation and an empty selection never starts payment', async () => {
  const plan = { identifier: 'monthly' };
  const confirmations = [];
  const purchase = async () => assert.fail('purchase must not start');
  await beginSubscriptionCheckout(plan, true, selected => { confirmations.push(selected); }, purchase);
  await beginSubscriptionCheckout(null, false, () => assert.fail('no plan'), purchase);
  assert.deepEqual(confirmations, [plan]);
});

test('completed checks return their result without aborting', async () => {
  let aborted = false;
  assert.equal(await withSubscriptionDeadline(async () => 'verified', () => { aborted = true; }, 50), 'verified');
  assert.equal(aborted, false);
});

test('hung token or network reads time out and abort, instead of loading forever', async () => {
  let aborted = false;
  await assert.rejects(
    withSubscriptionDeadline(() => new Promise(() => {}), () => { aborted = true; }, 5),
    SubscriptionCheckTimeout,
  );
  assert.equal(aborted, true);
});

test('failed checks preserve the error and clear their timeout', async () => {
  let aborted = false;
  const original = new Error('verification unavailable');
  await assert.rejects(withSubscriptionDeadline(async () => { throw original; }, () => { aborted = true; }, 5),
    (error) => error === original);
  await new Promise(resolve => setTimeout(resolve, 15));
  assert.equal(aborted, false);
});

test('a late response cannot replace a timeout result', async () => {
  let lateResolve;
  const pending = withSubscriptionDeadline(() => new Promise(resolve => { lateResolve = resolve; }), () => {}, 5);
  await assert.rejects(pending, SubscriptionCheckTimeout);
  lateResolve('late response');
  await assert.rejects(pending, SubscriptionCheckTimeout);
});
