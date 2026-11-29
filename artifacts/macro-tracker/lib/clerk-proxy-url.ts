export function resolveClerkProxyUrl(
  platform: 'web' | 'native',
  environmentProxyUrl?: string | null,
  nativeConfigProxyUrl?: string | null,
): string | undefined {
  const environmentUrl = environmentProxyUrl?.trim();
  if (environmentUrl) return environmentUrl;

  if (platform === 'web') return undefined;
  return nativeConfigProxyUrl?.trim() || undefined;
}
