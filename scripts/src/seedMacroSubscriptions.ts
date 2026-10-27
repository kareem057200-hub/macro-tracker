import { ReplitConnectors } from '@replit/connectors-sdk';

// Setup only: never run as part of server startup or deployment.
const projectId = 'proj3e0b7997';
const appId = 'app8cb6f4f937';
async function getUncachableRevenueCatClient() {
  const connectors = new ReplitConnectors();
  return async (path: string, body?: unknown) => {
    const response = await connectors.proxy('revenuecat', `/v2/projects/${projectId}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json() as any;
    if (!response.ok) throw new Error(`RevenueCat ${response.status}: ${JSON.stringify(data)}`);
    return data;
  };
}

const request = await getUncachableRevenueCatClient();
const products = (await request('/products?limit=100')).items;
const entitlements = (await request('/entitlements?limit=100')).items;
const entitlement = entitlements.find((e: any) => e.lookup_key === 'macro_pro') ??
  await request('/entitlements', { lookup_key: 'macro_pro', display_name: 'ماكروز بلس' });
const offerings = (await request('/offerings?limit=100')).items;
const offering = offerings.find((o: any) => o.lookup_key === 'macro_pro') ??
  await request('/offerings', { lookup_key: 'macro_pro', display_name: 'اشتراكات ماكروز' });
const packages = (await request(`/offerings/${offering.id}/packages?limit=100`)).items;
for (const plan of [
  { id: 'macro_monthly', name: 'ماكروز شهري', duration: 'P1M', price: 14800000, key: '$rc_monthly' },
  { id: 'macro_annual', name: 'ماكروز سنوي', duration: 'P1Y', price: 99800000, key: '$rc_annual' },
]) {
  const existing = products.find((p: any) => p.app_id === appId && p.store_identifier === plan.id);
  const product = existing ?? await request('/products', {
    app_id: appId, store_identifier: plan.id, type: 'subscription',
    display_name: plan.name, title: plan.name, subscription: { duration: plan.duration },
  });
  if (!existing) await request(`/products/${product.id}/test_store_prices`, {
    prices: [{ currency: 'SAR', amount_micros: plan.price }],
  });
  await request(`/entitlements/${entitlement.id}/actions/attach_products`, { product_ids: [product.id] });
  const pkg = packages.find((p: any) => p.lookup_key === plan.key) ??
    await request(`/offerings/${offering.id}/packages`, { lookup_key: plan.key, display_name: plan.name });
  await request(`/packages/${pkg.id}/actions/attach_products`, {
    products: [{ product_id: product.id, eligibility_criteria: 'all' }],
  });
  console.log(`Configured test subscription: ${plan.id}`);
}
console.log(JSON.stringify({ projectId, appId, entitlementId: entitlement.id, offeringId: offering.id }));
