export type AppReviewState = {
  firstSeenAt: number;
  status: 'pending' | 'completed';
  remindAt: number | null;
  snoozedOnce: boolean;
};

export function appleAppStoreUrl(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.hostname !== 'apps.apple.com' || !/\/id\d+(?:\/|$)/i.test(url.pathname)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function shouldShowAppReviewPrompt(
  state: AppReviewState,
  distinctLoggedMeals: number,
  now: number,
) {
  return state.status === 'pending'
    && distinctLoggedMeals >= 3
    && now - state.firstSeenAt >= TWO_DAYS_MS
    && (state.remindAt === null || now >= state.remindAt);
}

export function postponeAppReviewPrompt(state: AppReviewState, now: number): AppReviewState {
  if (state.snoozedOnce) return { ...state, status: 'completed', remindAt: null };
  return { ...state, snoozedOnce: true, remindAt: now + SEVEN_DAYS_MS };
}

export function finishAppReviewPrompt(state: AppReviewState): AppReviewState {
  return { ...state, status: 'completed', remindAt: null };
}
