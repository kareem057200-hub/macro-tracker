import { ReplitConnectors } from '@replit/connectors-sdk';

// Read-only provider probe. Never prints credentials, customer records or raw errors.
async function getUncachableRevenueCatClient() {
  const connector = new ReplitConnectors();
  return (path: string) => connector.proxy('revenuecat', path, { method: 'GET' });
}

async function main() {
  const project = process.env.REVENUECAT_PROJECT_ID;
  const entitlement = process.env.REVENUECAT_ENTITLEMENT_ID;
  if (!project || !entitlement) throw new Error('Billing project/entitlement configuration is missing');
  const request = await getUncachableRevenueCatClient();
  const response = await request(`/v2/projects/${encodeURIComponent(project)}/entitlements/${encodeURIComponent(entitlement)}`);
  const body = await response.json() as Record<string, unknown>;
  console.log(JSON.stringify({
    operation: 'read-configured-entitlement',
    status: response.status,
    configuredEntitlementFound: response.ok && body.id === entitlement,
    providerErrorType: !response.ok && typeof body.type === 'string' &&
      /^[a-z_]{1,80}$/.test(body.type) ? body.type : undefined,
  }));
  if (!response.ok) process.exitCode = 1;
  const customer = process.argv[2];
  if (customer) {
    const root = `/v2/projects/${encodeURIComponent(project)}/customers/${encodeURIComponent(customer)}`;
    for (const resource of ['', '/subscriptions?limit=100', '/active_entitlements?limit=100', '/active_entitlements?limit=100&environment=production']) {
      const result = await request(root + resource);
      const payload = await result.json() as Record<string, unknown>;
      console.log(JSON.stringify({
        operation: resource || 'customer',
        status: result.status,
        itemCount: Array.isArray(payload.items) ? payload.items.length : undefined,
        providerErrorType: typeof payload.type === 'string' && /^[a-z_]{1,80}$/.test(payload.type) ? payload.type : undefined,
      }));
    }
  }
}

main().catch(() => {
  console.error('Read-only billing probe failed before a valid provider response.');
  process.exitCode = 1;
});
