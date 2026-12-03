// Tác dụng: Chọn đường gọi Gemini theo env `GEMINI_BACKEND`: AI Studio (API key, `@google/generative-ai`) hoặc
//   Vertex AI (service account, `@google/genai`, tính vào Cloud Billing nên dùng được credit GCP). Hai provider
//   Gemini (AI + giọng nói) chỉ gọi file này, nhận cùng một kiểu kết quả.
//
// ĐỌC THEO LUỒNG (VERTEX-1, 03/12/2026)
//   GeminiAiProvider / GeminiSpeechToTextProvider
//     -> createGeminiClient(env)            (tạo 1 lần trong constructor)
//     -> client.getModel({model, systemInstruction, generationConfig})
//     -> model.generateContent({contents}, {signal})
//          aistudio: SDK cũ, kết quả trả nguyên
//          vertex  : ai.models.generateContent(...) rồi "đóng gói" lại thành { response: { text(), candidates,
//                    promptFeedback, usageMetadata } } giống SDK cũ -> code kiểm tra output phía sau không đổi.
//   Lỗi HTTP của cả hai SDK đều có `status` dạng số -> provider-retry / classifyProviderError dùng chung.
import { GoogleGenerativeAI } from '@google/generative-ai';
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
  // temperature, maxOutputTokens, responseMimeType, thinkingConfig: cùng tên ở cả hai SDK.
  generationConfig: Record<string, unknown>;
}

// Phần kết quả mà hai provider thực sự đọc (tập con của kiểu SDK cũ).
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
  return env.GEMINI_BACKEND === 'vertex' ? vertexClient(env) : aiStudioClient(env);
}

function aiStudioClient(env: GeminiEnv): GeminiClient {
  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  return {
    backend: 'aistudio',
    getModel: (params) =>
      // generationConfig la Record vi thinkingConfig chua co trong kieu cua SDK 0.24 (van duoc gui nguyen len REST).
      genAI.getGenerativeModel(params as never) as unknown as GeminiModel,
  };
}

function vertexClient(env: GeminiEnv): GeminiClient {
  if (!env.VERTEX_PROJECT_ID) throw new Error('GEMINI_BACKEND=vertex cần VERTEX_PROJECT_ID');
  const ai = new GoogleGenAI({
    vertexai: true,
    project: env.VERTEX_PROJECT_ID,
    location: env.VERTEX_LOCATION || 'global',
    // Khong co file khoa -> google-auth-library tu tim Application Default Credentials.
    ...(env.VERTEX_KEY_FILE ? { googleAuthOptions: { keyFilename: env.VERTEX_KEY_FILE } } : {}),
  });
  return {
    backend: 'vertex',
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
