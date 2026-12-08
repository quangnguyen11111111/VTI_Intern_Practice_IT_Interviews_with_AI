// Tác dụng: Kiểm thử GeminiSpeechToTextProvider gửi giới hạn suy nghĩ (STT_THINKING_BUDGET, 08/12/2026): mặc định 0 để
//   chép lời không bị treo; maxOutputTokens cộng thêm ngân sách suy nghĩ; kết quả trả về đúng chữ + token.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ getModel: vi.fn(), generateContent: vi.fn() }));

vi.mock('../../src/services/ai/providers/gemini-client', () => ({
  createGeminiClient: () => ({
    backend: 'aistudio',
    getModel: (params: unknown) => {
      sdk.getModel(params);
      return { generateContent: sdk.generateContent };
    },
  }),
}));

import { GeminiSpeechToTextProvider } from '../../src/services/speech/providers/GeminiSpeechToTextProvider';
import type { AppEnv } from '../../src/config/env';
import type { TranscribeInput } from '../../src/services/speech/providers/ISpeechToTextProvider';

const env = (budget: number) =>
  ({ STT_GEMINI_MODEL: 'gemini-3.6-flash', GEMINI_MODEL: 'x', STT_TIMEOUT_MS: 5000, STT_THINKING_BUDGET: budget }) as unknown as AppEnv;

const input: TranscribeInput = { audio: Buffer.from('RIFF'), mimeType: 'audio/wav', language: 'VI', hints: [] };

beforeEach(() => {
  vi.clearAllMocks();
  sdk.generateContent.mockResolvedValue({
    response: {
      candidates: [{ finishReason: 'STOP' }],
      text: () => 'Em dùng Node.js',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 },
    },
  });
});

describe('GeminiSpeechToTextProvider — giới hạn suy nghĩ', () => {
  it('STT_THINKING_BUDGET=0: gửi thinkingBudget 0, maxOutputTokens giữ 2048', async () => {
    const result = await new GeminiSpeechToTextProvider(env(0)).transcribe(input);
    const config = sdk.getModel.mock.calls[0][0].generationConfig;
    expect(config.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(config.maxOutputTokens).toBe(2048);
    expect(config.temperature).toBe(0);
    expect(result).toMatchObject({ text: 'Em dùng Node.js', model: 'gemini-3.6-flash', usage: { totalTokens: 15 } });
  });

  it('ngân sách > 0 thì cộng vào maxOutputTokens (token suy nghĩ tính chung)', async () => {
    await new GeminiSpeechToTextProvider(env(256)).transcribe(input);
    const config = sdk.getModel.mock.calls[0][0].generationConfig;
    expect(config.thinkingConfig).toEqual({ thinkingBudget: 256 });
    expect(config.maxOutputTokens).toBe(2048 + 256);
  });
});
