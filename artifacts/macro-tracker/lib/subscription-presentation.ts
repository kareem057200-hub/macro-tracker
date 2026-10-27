import type { ServerState } from './subscriptions';

export type SubscriptionDisplayState = 'active' | 'inactive' | 'checking' | 'signedOut' | 'offline' | 'unavailable' | 'error';

/** Only a successful server answer with configured && active counts as a verified subscriber. */
export function deriveSubscriptionState(server: ServerState, userId: string | null): SubscriptionDisplayState {
  if (!userId) return 'signedOut';
  switch (server.kind) {
    case 'ok':
      if (!server.status.configured) return 'unavailable';
      return server.status.active ? 'active' : 'inactive';
    case 'signedOut':
      return 'signedOut';
    case 'offline':
      return 'offline';
    case 'unavailable':
      return 'unavailable';
    case 'error':
      return 'error';
    default:
      return 'checking';
  }
}

export function isSubscriptionTestMode(server: ServerState, configuredMode: 'test' | 'live'): boolean {
  return (server.kind === 'ok' ? server.status.mode : configuredMode) === 'test';
}
