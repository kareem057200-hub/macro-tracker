import type { ReplitConnectors } from '@replit/connectors-sdk';

// The managed connection may provide customer read permission without write.
// A separately scoped V2 secret can authorize only customer mutations, while
// reads and catalog operations keep using the existing managed connection.
export function customerWriter(
  connector: Pick<ReplitConnectors, 'proxy'>,
  apiKey = process.env.REVENUECAT_CUSTOMER_WRITE_KEY,
  fetcher: typeof fetch = fetch,
) {
  return async (path: string, body: unknown): Promise<Response> => {
    if (!/^\/v2\/projects\/[^/?#]+\/customers(?:\/[^/?#]+\/actions\/grant_entitlement)?$/.test(path)) {
      throw new Error('Unsupported RevenueCat customer mutation');
    }
    const key = apiKey?.trim();
    if (!key) return connector.proxy('revenuecat', path, { method: 'POST', body });
    return fetcher(`https://api.revenuecat.com${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      redirect: 'error',
    });
  };
}
