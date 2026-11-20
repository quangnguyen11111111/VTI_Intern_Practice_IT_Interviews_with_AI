// Tác dụng: Script phụ trợ (chạy tay).
export interface TokenBaselineRow {
  sessionId: string;
  flow: 'LEGACY' | 'OUTBOX';
  action: 'GENERATE_QUESTIONS' | 'SUBMIT_ANSWERS' | 'EVALUATE_ANSWERS';
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  capturedAt: string;
}

const REQUIRED_SAMPLES = 10;

// Pure so P0-7's acceptance check (>= 10 samples) can be unit tested without a
// live Gemini call or a Mongo connection; src/scripts/token-baseline-report.ts
// does the actual DB read and writes this output to docs/metrics/token-baseline.md.
export function formatTokenBaselineTable(rows: TokenBaselineRow[]): string {
  const header = '| Session | Flow | Action | Prompt | Candidates | Total | Captured At |\n' +
    '|---|---|---|--:|--:|--:|---|';
  const body = rows
    .map((r) => `| ${r.sessionId} | ${r.flow} | ${r.action} | ${r.promptTokens} | ${r.candidatesTokens} | ${r.totalTokens} | ${r.capturedAt} |`)
    .join('\n');
  const totalTokens = rows.reduce((sum, r) => sum + r.totalTokens, 0);
  const avgTokens = rows.length > 0 ? Math.round(totalTokens / rows.length) : 0;
  const warning = rows.length < REQUIRED_SAMPLES
    ? `\n\n> ⚠️ Only ${rows.length}/${REQUIRED_SAMPLES} samples captured — not enough to call this a baseline yet (P0-7).`
    : '';
  return `${header}\n${body}\n\n**Samples:** ${rows.length} · **Average total tokens/call:** ${avgTokens}${warning}`;
}
