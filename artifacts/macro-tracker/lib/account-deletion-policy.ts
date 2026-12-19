import { parseStartupOfflineIdentity } from './startup-offline-identity.ts';

export async function deleteAccountBeforeReminderCleanup(
  deleteAccount: () => Promise<unknown>,
  cancelReminders: () => Promise<void>,
): Promise<{ reminderCleanupFailed: boolean }> {
  await deleteAccount();
  try {
    await cancelReminders();
    return { reminderCleanupFailed: false };
  } catch {
    return { reminderCleanupFailed: true };
  }
}

export function isAccountOwnedStorageKey(key: string, userId: string): boolean {
  if (!userId) return false;
  const diaryPrefix = `macro-tracker-local-v1:user:${userId}`;
  const favoritesPrefix = `macro-tracker-favorites-v2:user:${userId}`;
  const privateOwnerSuffix = `:owner:user:${userId}`;
  return key === diaryPrefix || key.startsWith(`${diaryPrefix}:`) ||
    key === favoritesPrefix || key.startsWith(`${favoritesPrefix}:`) ||
    key.endsWith(privateOwnerSuffix);
}

export function accountProgressPhotoUris(raw: string | null, documentDirectory: string | null): string[] {
  if (!raw || !documentDirectory) return [];
  let photos: unknown;
  try {
    photos = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(photos)) return [];
  const directory = documentDirectory.endsWith('/') ? documentDirectory : `${documentDirectory}/`;
  const folder = `${directory}body-progress/`;
  const output = new Set<string>();
  for (const photo of photos) {
    if (!photo || typeof photo !== 'object' || Array.isArray(photo)) continue;
    const uri = (photo as Record<string, unknown>).uri;
    if (typeof uri !== 'string') continue;
    if (!uri.startsWith(folder)) continue;
    try {
      const relativePath = decodeURIComponent(uri.slice(folder.length));
      if (!relativePath || relativePath.split('/').some((segment) => segment === '..' || segment === '.')) continue;
      output.add(uri);
    } catch {
      // Malformed local metadata must never broaden file deletion.
    }
  }
  return [...output];
}

export function startupIdentityBelongsToUser(raw: string | null, userId: string): boolean {
  if (!raw || !userId) return false;
  const identity = parseStartupOfflineIdentity(raw);
  return identity?.kind === 'account' && identity.userId === userId;
}
