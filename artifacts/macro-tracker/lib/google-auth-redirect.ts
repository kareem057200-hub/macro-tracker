export type GoogleAuthPlatform = 'web' | 'native';

export function googleRedirectUriFor(
  platform: GoogleAuthPlatform,
  domain: string | undefined,
  fallbackUri: string,
): string {
  // Browser OAuth must return to the browser app, not a native deep link.
  if (platform === 'web') return fallbackUri;

  const host = domain?.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return host ? `https://${host}/api/auth/oauth-callback` : fallbackUri;
}
