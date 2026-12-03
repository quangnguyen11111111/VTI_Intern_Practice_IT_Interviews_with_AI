// Tác dụng: Kiểm thử định dạng báo cáo token: tách trung bình theo lần gọi và theo phiên (F-17).
import { describe, expect, it } from 'vitest';
import { formatTokenBaselineTable, TokenBaselineRow } from '../../src/scripts/token-baseline-format';

const row = (overrides: Partial<TokenBaselineRow> = {}): TokenBaselineRow => ({
  sessionId: '507f1f77bcf86cd799439011',
  flow: 'OUTBOX',
  action: 'GENERATE_QUESTIONS',
  promptTokens: 100,
  candidatesTokens: 50,
  totalTokens: 150,
  capturedAt: '2026-10-12T00:00:00.000Z',
  ...overrides,
});
const session = (totalTokens: number) => row({ flow: 'LEGACY', action: 'SESSION_TOTAL', totalTokens });

describe('formatTokenBaselineTable (P0-7)', () => {
  it('renders one markdown row per sample with the average total tokens per call', () => {
    const table = formatTokenBaselineTable([row({ totalTokens: 100 }), row({ totalTokens: 200 })]);
    expect(table).toContain('| 507f1f77bcf86cd799439011 | OUTBOX | GENERATE_QUESTIONS | 100 | 50 | 100 |');
    expect(table).toContain('**AI calls (OUTBOX):** 2 · **Average total tokens/call:** 150');
  });

  it('F-17: does not mix whole-session totals into the per-call average', () => {
    const table = formatTokenBaselineTable([row({ totalTokens: 2000 }), session(7000), session(6000)]);
    expect(table).toContain('**Average total tokens/call:** 2000');
    expect(table).toContain('**Sessions:** 2 · **Average total tokens/session:** 6500');
  });

  it('warns when fewer than 10 sessions were captured', () => {
    const table = formatTokenBaselineTable([session(7000), row()]);
    expect(table).toContain('Only 1/10 sessions captured');
  });

  it('does not warn once the 10-session acceptance threshold is met', () => {
    const table = formatTokenBaselineTable(Array.from({ length: 10 }, () => session(7000)));
    expect(table).not.toContain('⚠️');
  });

  it('handles an empty sample set without dividing by zero', () => {
    const table = formatTokenBaselineTable([]);
    expect(table).toContain('**Average total tokens/call:** 0');
    expect(table).toContain('**Average total tokens/session:** 0');
  });
});
