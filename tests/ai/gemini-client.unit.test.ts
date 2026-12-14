// Tác dụng: Kiểm thử chọn đường gọi Gemini (VERTEX-1, SDK-1): cả hai đường đều dùng `@google/genai`; mặc định AI Studio
//   bằng API key; `GEMINI_BACKEND=vertex` dựng client Vertex đúng project/location/khoá; gửi đúng cấu hình và đóng gói
//   kết quả cùng một kiểu; env thiếu project bị chặn.
import { beforeEach, describe, expect, it, vi } from 'vitest';

// SDK-1: chi con mot thu vien; vertexCtor / vertexGenerate ghi lai moi lan dung GoogleGenAI (ca AI Studio lan Vertex).
const sdk = vi.hoisted(() => ({
  vertexCtor: vi.fn(),
  vertexGenerate: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: sdk.vertexGenerate };
    constructor(options: unknown) { sdk.vertexCtor(options); }
  },
}));

import { createGeminiClient } from '../../src/services/ai/providers/gemini-client';

const params = {
  model: 'gemini-3.6-flash',
  systemInstruction: 'SYSTEM',
  generationConfig: { temperature: 0.5, maxOutputTokens: 100, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 8 } },
};
const request = { contents: [{ role: 'user', parts: [{ text: 'hello' }] }] };

beforeEach(() => vi.clearAllMocks());

describe('VERTEX-1 createGeminiClient', () => {
  it('mặc định (không có GEMINI_BACKEND) đi AI Studio bằng API key qua @google/genai, không bật vertexai', () => {
    const client = createGeminiClient({ GEMINI_API_KEY: 'studio-key' });
    expect(client.backend).toBe('aistudio');
    expect(sdk.vertexCtor).toHaveBeenCalledWith({ apiKey: 'studio-key' });
  });

  it('SDK-1: AI Studio gửi cùng cấu hình và trả kết quả cùng kiểu với Vertex', async () => {
    sdk.vertexGenerate.mockResolvedValue({
      text: '{"ok":true}',
      candidates: [{ finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 2, candidatesTokenCount: 1, totalTokenCount: 3 },
    });
    const signal = new AbortController().signal;
    const result = await createGeminiClient({ GEMINI_API_KEY: 'studio-key' }).getModel(params).generateContent(request, { signal });
    expect(sdk.vertexGenerate).toHaveBeenCalledWith({
      model: 'gemini-3.6-flash',
      contents: request.contents,
      config: { ...params.generationConfig, systemInstruction: 'SYSTEM', abortSignal: signal },
    });
    expect(result.response.text()).toBe('{"ok":true}');
    expect(result.response.candidates).toEqual([{ finishReason: 'STOP' }]);
    expect(result.response.usageMetadata).toEqual({ promptTokenCount: 2, candidatesTokenCount: 1, totalTokenCount: 3 });
  });

  it('vertex: dựng client với project, location, file khoá; không gửi API key AI Studio', () => {
    const client = createGeminiClient({
      GEMINI_API_KEY: 'studio-key', GEMINI_BACKEND: 'vertex',
      VERTEX_PROJECT_ID: 'my-project', VERTEX_LOCATION: 'global', VERTEX_KEY_FILE: 'C:/keys/sa.json',
    });
    expect(client.backend).toBe('vertex');
    expect(sdk.vertexCtor).toHaveBeenCalledWith({
      vertexai: true, project: 'my-project', location: 'global',
      googleAuthOptions: { keyFilename: 'C:/keys/sa.json' },
    });
    expect(JSON.stringify(sdk.vertexCtor.mock.calls[0][0])).not.toContain('studio-key');
    expect(sdk.vertexCtor).toHaveBeenCalledTimes(1);
  });

  it('vertex không có file khoá -> để thư viện tự tìm Application Default Credentials', () => {
    createGeminiClient({ GEMINI_API_KEY: '', GEMINI_BACKEND: 'vertex', VERTEX_PROJECT_ID: 'p', VERTEX_LOCATION: 'us-central1', VERTEX_KEY_FILE: '' });
    expect(sdk.vertexCtor.mock.calls[0][0]).toEqual({ vertexai: true, project: 'p', location: 'us-central1' });
  });

  it('vertex: gửi cùng cấu hình (system, nhiệt độ, token, thinking, abort) và trả kết quả đã đóng gói', async () => {
    sdk.vertexGenerate.mockResolvedValue({
      text: '{"ok":true}',
      candidates: [{ finishReason: 'STOP', content: { parts: [] } }],
      promptFeedback: undefined,
      usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3, totalTokenCount: 8 },
    });
    const client = createGeminiClient({ GEMINI_API_KEY: '', GEMINI_BACKEND: 'vertex', VERTEX_PROJECT_ID: 'p' });
    const signal = new AbortController().signal;
    const result = await client.getModel(params).generateContent(request, { signal });

    expect(sdk.vertexGenerate).toHaveBeenCalledWith({
      model: 'gemini-3.6-flash',
      contents: request.contents,
      config: { ...params.generationConfig, systemInstruction: 'SYSTEM', abortSignal: signal },
    });
    expect(result.response.text()).toBe('{"ok":true}');
    expect(result.response.candidates).toEqual([{ finishReason: 'STOP' }]);
    expect(result.response.promptFeedback).toBeUndefined();
    expect(result.response.usageMetadata).toEqual({ promptTokenCount: 5, candidatesTokenCount: 3, totalTokenCount: 8 });
  });

  it('vertex: bị chặn an toàn -> giữ blockReason để provider từ chối output', async () => {
    sdk.vertexGenerate.mockResolvedValue({ text: undefined, candidates: [], promptFeedback: { blockReason: 'SAFETY' } });
    const client = createGeminiClient({ GEMINI_API_KEY: '', GEMINI_BACKEND: 'vertex', VERTEX_PROJECT_ID: 'p' });
    const result = await client.getModel(params).generateContent(request, { signal: new AbortController().signal });
    expect(result.response.promptFeedback).toEqual({ blockReason: 'SAFETY' });
    expect(result.response.text()).toBe('');
  });

  it('vertex: lỗi HTTP giữ nguyên `status` số để provider-retry phân loại (429/5xx thử lại)', async () => {
    sdk.vertexGenerate.mockRejectedValue(Object.assign(new Error('quota'), { status: 429 }));
    const client = createGeminiClient({ GEMINI_API_KEY: '', GEMINI_BACKEND: 'vertex', VERTEX_PROJECT_ID: 'p' });
    await expect(client.getModel(params).generateContent(request, { signal: new AbortController().signal }))
      .rejects.toMatchObject({ status: 429 });
  });

  it('vertex thiếu project -> báo lỗi rõ ràng', () => {
    expect(() => createGeminiClient({ GEMINI_API_KEY: '', GEMINI_BACKEND: 'vertex', VERTEX_PROJECT_ID: '' }))
      .toThrow(/VERTEX_PROJECT_ID/);
  });
});
