// Tác dụng: Kiểm thử định dạng báo cáo token.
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

describe('formatTokenBaselineTable (P0-7)', () => {
  it('renders one markdown row per sample with the average total tokens', () => {
    const table = formatTokenBaselineTable([row({ totalTokens: 100 }), row({ totalTokens: 200 })]);
    expect(table).toContain('| 507f1f77bcf86cd799439011 | OUTBOX | GENERATE_QUESTIONS | 100 | 50 | 100 |');
    expect(table).toContain('**Samples:** 2');
    expect(table).toContain('**Average total tokens/call:** 150');
  });

  it('warns when fewer than 10 samples were captured', () => {
    const table = formatTokenBaselineTable([row()]);
    expect(table).toContain('Only 1/10 samples captured');
  });

  it('does not warn once the 10-sample acceptance threshold is met', () => {
    const table = formatTokenBaselineTable(Array.from({ length: 10 }, () => row()));
    expect(table).not.toContain('⚠️');
  });

  it('handles an empty sample set without dividing by zero', () => {
    const table = formatTokenBaselineTable([]);
    expect(table).toContain('**Average total tokens/call:** 0');
  });
});
