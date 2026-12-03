// Tác dụng: Định dạng bảng token cho `npm run metrics:token-baseline` (hàm thuần, có test): tách số của TỪNG lần gọi AI
//   (OUTBOX) với TỔNG cả phiên (SESSION_TOTAL, từ InterviewSession.metadata), mỗi loại một số trung bình riêng.
export interface TokenBaselineRow {
  sessionId: string;
  flow: 'LEGACY' | 'OUTBOX';
  /** SESSION_TOTAL = tổng token cả phiên (sinh câu + hỏi nối tiếp + chấm điểm), không phải một lần gọi. */
  action: 'GENERATE_QUESTIONS' | 'SUBMIT_ANSWERS' | 'EVALUATE_ANSWERS' | 'SESSION_TOTAL';
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  capturedAt: string;
}

const REQUIRED_SESSIONS = 10;

const average = (values: number[]) =>
  values.length > 0 ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : 0;

// Pure so P0-7's acceptance check (>= 10 sessions) can be unit tested without a
// live Gemini call or a Mongo connection; src/scripts/token-baseline-report.ts
// does the actual DB read. F-17: trước đây một số "Average total tokens/call" trộn cả
// dòng một-lần-gọi lẫn dòng tổng-cả-phiên, nên số đó vô nghĩa; nay tách hai số.
export function formatTokenBaselineTable(rows: TokenBaselineRow[]): string {
  const header = '| Session | Flow | Action | Prompt | Candidates | Total | Captured At |\n' +
    '|---|---|---|--:|--:|--:|---|';
  const body = rows
    .map((r) => `| ${r.sessionId} | ${r.flow} | ${r.action} | ${r.promptTokens} | ${r.candidatesTokens} | ${r.totalTokens} | ${r.capturedAt} |`)
    .join('\n');
  const sessions = rows.filter((r) => r.action === 'SESSION_TOTAL');
  const calls = rows.filter((r) => r.action !== 'SESSION_TOTAL');
  const warning = sessions.length < REQUIRED_SESSIONS
    ? `\n\n> ⚠️ Only ${sessions.length}/${REQUIRED_SESSIONS} sessions captured — not enough to call this a baseline yet (P0-7).`
    : '';
  return (
    `${header}\n${body}\n\n` +
    `**Sessions:** ${sessions.length} · **Average total tokens/session:** ${average(sessions.map((r) => r.totalTokens))}\n\n` +
    `**AI calls (OUTBOX):** ${calls.length} · **Average total tokens/call:** ${average(calls.map((r) => r.totalTokens))}` +
    warning
  );
}
