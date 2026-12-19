/** Pure update decisions (no Expo imports) so they can be tested with plain node. */
export type UpdatePhase = 'unsupported' | 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'offline';

export const MIN_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Automatic (non-manual) checks never run while busy, mid-download, ready to install, or too soon. */
export function canCheck(phase: UpdatePhase, busy: boolean, supported: boolean) {
  return supported && !busy && phase !== 'downloading' && phase !== 'ready';
}
/** Automatic checks download available updates in the background; manual checks keep the existing confirmation step. */
export function shouldAutoFetch(manual: boolean, phase: UpdatePhase, supported: boolean) {
  return supported && !manual && phase !== 'downloading' && phase !== 'ready';
}
export function foregroundCheckDue(now: number, lastCheck: number) {
  return now - lastCheck > MIN_CHECK_INTERVAL_MS;
}
/** A deferred update stays quiet on automatic checks but is shown again on a manual check or a newer update id. */
export function isDeferred(manual: boolean, deferredId: string | null, availableId: string) {
  return !manual && deferredId === availableId;
}
/** The banner demands attention only for a not-deferred available update or an in-flight/ready one. */
export function isProminent(phase: UpdatePhase, deferred: boolean) {
  return (phase === 'available' && !deferred) || phase === 'downloading' || phase === 'ready';
}
/** Restart prompt: unsaved work makes the confirm destructive and adds a warning line. */
export function installPrompt(unsavedCount: number, text: { body: string; unsaved: (n: number) => string }) {
  return {
    body: text.body + (unsavedCount ? `\n\n${text.unsaved(unsavedCount)}` : ''),
    destructive: unsavedCount > 0,
  };
}
