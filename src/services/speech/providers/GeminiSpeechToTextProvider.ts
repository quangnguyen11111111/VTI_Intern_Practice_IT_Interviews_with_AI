// Tác dụng: STT bằng Gemini (audio inline), qua AI Studio hoặc Vertex AI theo `GEMINI_BACKEND` (`gemini-client.ts`).
import { inject, injectable } from 'tsyringe';
import { AppEnv } from '../../../config/env';
import { providerRetry } from '../../ai/provider-retry';
import { outputError } from '../../ai/prompt-security';
import { ISpeechToTextProvider, TranscribeInput, TranscribeResult } from './ISpeechToTextProvider';
import { transcribePrompt } from '../transcribe-prompt';
import { createGeminiClient, GeminiClient } from '../../ai/providers/gemini-client';

const MAX_OUTPUT_TOKENS = 2048;

// P4-21: chep loi bang Gemini (audio inline). Khong log prompt, audio hay ket qua.
// Trien khai that phai dung goi tra phi (goi mien phi co the dung du lieu de huan luyen); Vertex luon tinh phi.
@injectable()
export class GeminiSpeechToTextProvider implements ISpeechToTextProvider {
  private readonly client: GeminiClient;

  constructor(@inject('AppEnv') private readonly env: AppEnv) {
    this.client = createGeminiClient(env);
  }

  async transcribe(input: TranscribeInput): Promise<TranscribeResult> {
    const modelName = this.env.STT_GEMINI_MODEL || this.env.GEMINI_MODEL;
    const prompt = transcribePrompt(input.language, input.hints);
    const model = this.client.getModel({
      model: modelName,
      systemInstruction: prompt.systemInstruction,
      // thinkingBudget: chép lời không cần "suy nghĩ"; để model tự quyết thì có lúc treo tới STT_TIMEOUT_MS (08/12/2026).
      // maxOutputTokens tính cả token suy nghĩ nên cộng thêm ngân sách (như GeminiAiProvider).
      generationConfig: {
        temperature: 0,
        maxOutputTokens: MAX_OUTPUT_TOKENS + this.env.STT_THINKING_BUDGET,
        responseMimeType: 'text/plain',
        thinkingConfig: { thinkingBudget: this.env.STT_THINKING_BUDGET },
      },
    });
    const timeoutMs = this.env.STT_TIMEOUT_MS;
    const result = await providerRetry(
      (signal) =>
        model.generateContent(
          {
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: input.mimeType, data: input.audio.toString('base64') } },
                  { text: prompt.userContent },
                ],
              },
            ],
          },
          { signal: input.signal ? AbortSignal.any([signal, input.signal]) : signal }
        ),
      { attempts: 2, totalMs: timeoutMs, attemptMs: timeoutMs, baseMs: 250 }
    );
    const response = result.response;
    if (response.promptFeedback?.blockReason || response.candidates?.length !== 1) throw outputError();
    const finish = response.candidates[0].finishReason;
    if (finish !== 'STOP' && finish !== 'MAX_TOKENS') throw outputError();
    const usage = response.usageMetadata;
    return {
      text: response.text(),
      provider: 'gemini',
      model: modelName,
      usage: {
        promptTokens: usage?.promptTokenCount ?? 0,
        candidatesTokens: usage?.candidatesTokenCount ?? 0,
        totalTokens: usage?.totalTokenCount ?? 0,
      },
    };
  }
}
