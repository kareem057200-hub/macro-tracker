export type AppReviewState = {
  firstSeenAt: number;
  status: 'pending' | 'completed';
  remindAt: number | null;
  snoozedOnce: boolean;
};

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
