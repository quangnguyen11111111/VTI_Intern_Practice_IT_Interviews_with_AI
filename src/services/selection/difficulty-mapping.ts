// Tác dụng: Chuyển Easy/Medium/Hard ↔ độ khó số (không phụ thuộc DI).
// Pure helper, deliberately kept dependency-free (no tsyringe decorators): callers that only
// need this conversion must not be forced to pull in QuestionSelectionService's full DI graph
// (that previously broke any test/module importing it before the app's reflect-metadata polyfill loads).
export function mapLegacyDifficulty(value: string): number {
  if (value === 'Easy') return 2;
  if (value === 'Hard') return 4;
  return 3;
}
