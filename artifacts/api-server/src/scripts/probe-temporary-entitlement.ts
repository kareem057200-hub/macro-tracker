import { ReplitConnectors } from '@replit/connectors-sdk';
import { customerWriter } from '../lib/revenuecat-customer-write';

// Run only with explicit owner consent for the specified dedicated test account.
// One grant attempt, fixed ten-minute expiry, no purchase or automatic retry.
async function getUncachableRevenueCatClient() {
  return new ReplitConnectors();
}

function safeType(value: unknown) {
  return typeof value === 'string' && /^[a-zA-Z0-9_.-]{1,80}$/.test(value) ? value : undefined;
}

async function main() {
  const [customer, consent] = process.argv.slice(2);
  const project = process.env.REVENUECAT_PROJECT_ID;
  const entitlement = process.env.REVENUECAT_ENTITLEMENT_ID;
  if (!customer || consent !== '--consented-ten-minutes' || !project || !entitlement) {
    throw new Error('Explicit consent, test customer and billing configuration are required.');
  }
  const connector = await getUncachableRevenueCatClient();
  const root = `/v2/projects/${encodeURIComponent(project)}/customers/${encodeURIComponent(customer)}`;
  const read = async () => {
    const response = await connector.proxy('revenuecat', `${root}/active_entitlements?limit=100`, { method: 'GET' });
    const data = await response.json() as { items?: Array<{ entitlement_id: string; expires_at: number }> };
    if (!response.ok || !Array.isArray(data.items)) throw new Error('Preflight access verification failed');
    return data.items;
  };
  const existing = await read();
  if (existing.some(item => item.entitlement_id === entitlement)) {
    throw new Error('Existing access detected; refusing to alter it.');
  }
  const expiresAt = Date.now() + 10 * 60 * 1000;
  console.log(JSON.stringify({ operation: 'temporary-grant-attempt', expiresAt: new Date(expiresAt).toISOString() }));
  const response = await customerWriter(connector)(`${root}/actions/grant_entitlement`, {
    entitlement_id: entitlement, expires_at: expiresAt,
  });
  const data = await response.json() as Record<string, unknown>;
  console.log(JSON.stringify({
    operation: 'temporary-grant-result',
    status: response.status,
    providerErrorType: safeType(data.type),
    parameter: safeType(data.param),
  }));
  if (!response.ok) { process.exitCode = 1; return; }
  const verified = (await read()).find(item => item.entitlement_id === entitlement);
  console.log(JSON.stringify({
    operation: 'temporary-grant-verification',
    active: Boolean(verified),
    expiryMatches: verified?.expires_at === expiresAt,
    expiresAt: verified && Number.isFinite(verified.expires_at) ? new Date(verified.expires_at).toISOString() : undefined,
  }));
}

main().catch(() => {
  console.error('Diagnostic stopped. Do not retry a grant until its outcome has been checked.');
  process.exitCode = 1;
});
