export type StartupOfflineIdentity =
  | { kind: 'guest' }
  | { kind: 'account'; userId: string };

export const STARTUP_OFFLINE_IDENTITY_KEY = 'macro-tracker.last-verified-identity.v1';

export function encodeStartupOfflineIdentity(identity: StartupOfflineIdentity): string {
  return identity.kind === 'guest' ? 'guest' : `account:${identity.userId}`;
}

export function parseStartupOfflineIdentity(value: string | null): StartupOfflineIdentity | null {
  if (value === 'guest') return { kind: 'guest' };
  if (!value?.startsWith('account:')) return null;
  const userId = value.slice('account:'.length);
  return /^[a-zA-Z0-9_-]{1,128}$/.test(userId) ? { kind: 'account', userId } : null;
}
