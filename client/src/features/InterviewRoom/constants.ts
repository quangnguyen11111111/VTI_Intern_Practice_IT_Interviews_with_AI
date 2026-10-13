// Mirrors the backend defaults (src/domain/interview/constants.ts,
// InterviewSession setupData schema) so the timer has a sane fallback before
// a session's real question count and secondsPerQuestion have loaded.
export const DEFAULT_QUESTION_COUNT = 5;
export const DEFAULT_SECONDS_PER_QUESTION = 300;

// Whole-session countdown = per-question allowance from setup x question count.
export const computeSessionTimerSeconds = (
  secondsPerQuestion: number | undefined,
  questionCount: number,
): number =>
  (secondsPerQuestion ?? DEFAULT_SECONDS_PER_QUESTION) * (questionCount || DEFAULT_QUESTION_COUNT);
