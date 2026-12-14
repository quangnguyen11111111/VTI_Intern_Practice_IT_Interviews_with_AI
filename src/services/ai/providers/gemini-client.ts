// Tác dụng: Chọn đường gọi Gemini theo env `GEMINI_BACKEND`: AI Studio (API key) hoặc Vertex AI (service account, tính
//   vào Cloud Billing nên dùng được credit GCP). Cả hai đi qua MỘT thư viện `@google/genai`. Hai provider Gemini
//   (AI + giọng nói) chỉ gọi file này, nhận cùng một kiểu kết quả.
//
// ĐỌC THEO LUỒNG (VERTEX-1 03/12/2026, SDK-1 14/12/2026)
//   GeminiAiProvider / GeminiSpeechToTextProvider
//     -> createGeminiClient(env)            (tạo 1 lần trong constructor)
//     -> client.getModel({model, systemInstruction, generationConfig})
//     -> model.generateContent({contents}, {signal})
//          aistudio: new GoogleGenAI({ apiKey })
//          vertex  : new GoogleGenAI({ vertexai, project, location, khoá })
//          -> ai.models.generateContent(...) rồi "đóng gói" thành { response: { text(), candidates, promptFeedback,
//             usageMetadata } } -> code kiểm tra output phía sau không phụ thuộc thư viện.
//   SDK-1: trước đây nhánh aistudio dùng thư viện cũ `@google/generative-ai` (Google đã ngừng phát triển); nay gom về
//   `@google/genai`, nên chỉ còn một cách gọi và một cách đóng gói kết quả.
//   Lỗi HTTP của thư viện có `status` dạng số -> provider-retry / classifyProviderError dùng chung.
import { GoogleGenAI } from '@google/genai';
import { AppEnv } from '../../../config/env';

type GeminiEnv = Pick<AppEnv, 'GEMINI_API_KEY'> &
  Partial<Pick<AppEnv, 'GEMINI_BACKEND' | 'VERTEX_PROJECT_ID' | 'VERTEX_LOCATION' | 'VERTEX_KEY_FILE'>>;

export interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

export interface GeminiRequest {
  contents: { role: string; parts: GeminiPart[] }[];
}

export interface GeminiModelParams {
  model: string;
  systemInstruction: string;
  // temperature, maxOutputTokens, responseMimeType, thinkingConfig: gửi nguyên vào `config` của generateContent.
  generationConfig: Record<string, unknown>;
}

// Phần kết quả mà hai provider thực sự đọc.
export interface GeminiResult {
  response: {
    text(): string;
    candidates?: { finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
  };
}

export interface GeminiModel {
  generateContent(request: GeminiRequest, options: { signal: AbortSignal }): Promise<GeminiResult>;
}

export interface GeminiClient {
  readonly backend: 'aistudio' | 'vertex';
  getModel(params: GeminiModelParams): GeminiModel;
}

export function createGeminiClient(env: GeminiEnv): GeminiClient {
  if (env.GEMINI_BACKEND === 'vertex') {
    if (!env.VERTEX_PROJECT_ID) throw new Error('GEMINI_BACKEND=vertex cần VERTEX_PROJECT_ID');
    const ai = new GoogleGenAI({
      vertexai: true,
      project: env.VERTEX_PROJECT_ID,
      location: env.VERTEX_LOCATION || 'global',
      // Khong co file khoa -> google-auth-library tu tim Application Default Credentials.
      ...(env.VERTEX_KEY_FILE ? { googleAuthOptions: { keyFilename: env.VERTEX_KEY_FILE } } : {}),
    });
    return wrap('vertex', ai);
  }
  return wrap('aistudio', new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }));
}

function wrap(backend: GeminiClient['backend'], ai: GoogleGenAI): GeminiClient {
  return {
    backend,
    getModel: (params) => ({
      async generateContent(request, options) {
        const result = await ai.models.generateContent({
          model: params.model,
          contents: request.contents,
          config: {
            ...params.generationConfig,
            systemInstruction: params.systemInstruction,
            abortSignal: options.signal,
          },
        });
        return {
          response: {
            text: () => result.text ?? '',
            candidates: result.candidates?.map((candidate) => ({ finishReason: candidate.finishReason })),
            promptFeedback: result.promptFeedback?.blockReason
              ? { blockReason: String(result.promptFeedback.blockReason) }
              : undefined,
            usageMetadata: result.usageMetadata,
          },
        };
      },
    }),
  };
}
