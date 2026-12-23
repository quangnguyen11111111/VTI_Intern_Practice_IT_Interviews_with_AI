// Tác dụng: IAiProvider gọi Gemini (AI Studio hoặc Vertex AI, chọn bằng `GEMINI_BACKEND` qua `gemini-client.ts`):
//   sinh câu hỏi, chấm điểm, bóc tách tài liệu; cấu hình model/token theo loại request.
import { createHash } from 'node:crypto';
import { inject, injectable } from 'tsyringe';
import { AppEnv } from '../../../config/env';
import { logger } from '../../../infrastructure/logging/logger';
import { AiDocumentKind, IAiProvider, InterviewSetupPayload, AnswerPayload } from '../../../domain/interview/types';
import {
  EvaluationQuestion,
  EvaluationContext,
  generationPrompt,
  evaluationPrompt,
  parseProviderJson,
  validateGeneration,
  validateEvaluation,
  validateUsage,
  outputError,
} from '../prompt-security';
import { providerRetry } from '../provider-retry';
import { logRejectedOutput } from '../ai-output-log';
import { createGeminiClient, GeminiClient } from './gemini-client';

type RequestKind = 'GENERATION' | 'EVALUATION' | 'EXTRACTION' | 'PROBE' | 'CLARIFY' | 'CLOSING';

// Cau hoi noi tiep (P4-6) chi ~30 tu/ngon ngu; tran nho de gioi han chi phi, van du cho JSON
// song ngu (prompt da rang buoc do dai thuc te cua cau tra loi).
const PROBE_MAX_OUTPUT_TOKENS = 256;

// PROBE-1 (14/12/2026): cau noi tiep KHONG "suy nghi" (thinkingBudget 0 gui tuong minh; khong gui thi model tu suy
// nghi). Cau ~30 tu khong can suy luan dai, trong khi phong van cho toi da PROBE_TIMEOUT_MS (12 s, truoc la 6 s): do 14/12 voi
// ngan sach chung 1024 trung vi 16,6 s (8/10 lan qua 6 s), tat suy nghi 9,0 s. Cau lam ro (CLARIFY) van dung ngan
// sach chung vi phai phan biet "hoi lai" voi "xin dap an".
const PROBE_THINKING_BUDGET = 0;

// CLOSE-1: tra loi cau hoi cuoi buoi (song ngu, <= 80 tu moi ngon ngu) dai hon cau noi tiep -> tran rieng; cung khong
// suy nghi (ung vien dang cho, chi cau ngan tu thong tin JD).
const CLOSING_MAX_OUTPUT_TOKENS = 640;

@injectable()
export class GeminiAiProvider implements IAiProvider {
  private readonly client: GeminiClient;

  constructor(@inject('AppEnv') private readonly env: AppEnv) {
    this.client = createGeminiClient(env);
  }

  private maxOutputTokensFor(kind: RequestKind): number {
    switch (kind) {
      case 'GENERATION':
        return this.env.GEMINI_MAX_OUTPUT_TOKENS_GENERATION;
      case 'EVALUATION':
        return this.env.GEMINI_MAX_OUTPUT_TOKENS_EVALUATION;
      case 'EXTRACTION':
        return this.env.GEMINI_MAX_OUTPUT_TOKENS_EXTRACTION;
      case 'PROBE':
      case 'CLARIFY':
        return PROBE_MAX_OUTPUT_TOKENS;
      case 'CLOSING':
        return CLOSING_MAX_OUTPUT_TOKENS;
    }
  }

  // protected (F-09): scripts/scoring-eval.ts tao lop con de thu prompt cham diem nhap tren cung duong goi Gemini.
  // override (FITJ-1): model / nhiet do rieng cho mot loai goi; khong truyen = cau hinh chung.
  protected async request(
    systemInstruction: string,
    userContent: string,
    kind: RequestKind,
    override: { model?: string; temperature?: number } = {}
  ) {
    // Dev-only visibility into prompt size without ever writing prompt content to a log sink.
    if (this.env.NODE_ENV === 'development') {
      logger.debug('ai.prompt_debug', {
        promptLength: systemInstruction.length + userContent.length,
        promptHash: createHash('sha256').update(systemInstruction).update(userContent).digest('hex'),
      });
    }
    const thinkingBudget = kind === 'PROBE' || kind === 'CLOSING' ? PROBE_THINKING_BUDGET : (this.env.GEMINI_THINKING_BUDGET ?? 0);
    const sendThinking = kind === 'PROBE' || kind === 'CLOSING' || thinkingBudget > 0;
    const model = this.client.getModel({
      model: override.model ?? this.env.GEMINI_MODEL,
      systemInstruction,
      // maxOutputTokens tinh ca token suy nghi, nen cong them ngan sach suy nghi de phan JSON giu du ngan sach
      // cau hinh (C3).
      generationConfig: {
        temperature: override.temperature ?? this.env.GEMINI_TEMPERATURE,
        responseMimeType: 'application/json',
        maxOutputTokens: this.maxOutputTokensFor(kind) + thinkingBudget,
        ...(sendThinking
          ? { thinkingConfig: { thinkingBudget } }
          : {}),
      },
    });
    const result = await providerRetry(
      (signal) => model.generateContent({
        contents: [{ role: 'user', parts: [{ text: userContent }] }],
      }, { signal }),
    );
    // Ghi MA ly do (vd PROVIDER_FINISH_MAX_TOKENS) de biet vi sao output bi tu choi; khong ghi noi dung.
    const blockReason = result.response.promptFeedback?.blockReason;
    const finishReason = result.response.candidates?.[0]?.finishReason;
    if (blockReason || result.response.candidates?.length !== 1 || finishReason !== 'STOP') {
      const code = blockReason
        ? `PROVIDER_BLOCKED_${blockReason}`
        : result.response.candidates?.length !== 1
          ? 'PROVIDER_CANDIDATE_COUNT'
          : `PROVIDER_FINISH_${finishReason ?? 'NONE'}`;
      logRejectedOutput(String(code).toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 60), {
        length: result.response.usageMetadata?.candidatesTokenCount,
      });
      throw outputError();
    }
    let value: unknown;
    try {
      value = parseProviderJson(result.response.text());
    } catch {
      throw outputError();
    }
    const usage = result.response.usageMetadata;
    const audit = validateUsage({
      promptTokenCount: usage?.promptTokenCount ?? 0,
      candidatesTokenCount: usage?.candidatesTokenCount ?? 0,
      totalTokenCount: usage?.totalTokenCount ?? 0,
    });
    return { value, audit };
  }

  async generateQuestions(setupData: InterviewSetupPayload) {
    const prompt = generationPrompt(setupData);
    logger.info('ai.generating');
    const { value, audit } = await this.request(prompt.systemInstruction, prompt.userContent, 'GENERATION');
    return { data: validateGeneration(value), audit };
  }

  async evaluateAnswers(questions: EvaluationQuestion[], answers: AnswerPayload[], context?: EvaluationContext) {
    const prompt = evaluationPrompt(questions, answers, context);
    logger.info('ai.evaluating');
    const { value, audit } = await this.request(prompt.systemInstruction, prompt.userContent, 'EVALUATION');
    return { data: validateEvaluation(value, prompt.questions, prompt.answers), audit };
  }

  async extractDocument(kind: AiDocumentKind, systemInstruction: string, userContent: string) {
    // REDIRECT-1: kiem tra lac de chi tra mot nhan -> cung cau hinh voi cau noi tiep (khong suy nghi, 256 token).
    const requestKind: RequestKind =
      kind === 'INTERVIEW_PROBE' || kind === 'INTERVIEW_RELEVANCE'
        ? 'PROBE'
        : kind === 'INTERVIEW_CLARIFY'
          ? 'CLARIFY'
          : kind === 'INTERVIEW_CLOSING'
            ? 'CLOSING'
            : 'EXTRACTION';
    const override = this.overrideFor(kind);
    try {
      const { value, audit } = await this.request(systemInstruction, userContent, requestKind, override);
      return { data: value, audit };
    } catch (error) {
      // FITJ-1: model rieng (boc tach CV/JD, FITJ-3 nguoi phan Fit) bi tu choi han (AI_PROVIDER_REJECTED: 404 model preview
      // bi go, 400 khong ho tro tham so) -> thu MOT lan voi model chung truoc khi ben goi dung ban du phong. Loi tam thoi
      // (het gio, 5xx) khong thu lai o day: providerRetry da thu, them mot vong nua chi keo dai thoi gian cho.
      if (!override.model || (error as { code?: string })?.code !== 'AI_PROVIDER_REJECTED') throw error;
      logger.warn('ai.extraction_model_fallback', { extractionKind: kind as 'CV' | 'JD' | 'FIT_JUDGE', reasonCode: 'AI_PROVIDER_REJECTED' });
      const { value, audit } = await this.request(systemInstruction, userContent, requestKind, {
        ...(override.temperature !== undefined ? { temperature: override.temperature } : {}),
      });
      return { data: value, audit };
    }
  }

  // FITJ-1: chi boc tach CV/JD dung GEMINI_EXTRACTION_MODEL / _TEMPERATURE; FITJ-3: nguoi phan Fit dung
  // GEMINI_FIT_JUDGE_MODEL / _TEMPERATURE (de trong = cau hinh chung). Cac loai khac cung kieu 'EXTRACTION' (viet lai CV,
  // soan / duyet cau hoi, ca nhan hoa) giu cau hinh chung.
  private overrideFor(kind: AiDocumentKind): { model?: string; temperature?: number } {
    const pick = (model: string, temperature: number | null | undefined) => ({
      ...(model ? { model } : {}),
      ...(temperature !== null && temperature !== undefined ? { temperature } : {}),
    });
    if (kind === 'CV' || kind === 'JD') return pick(this.env.GEMINI_EXTRACTION_MODEL, this.env.GEMINI_EXTRACTION_TEMPERATURE);
    if (kind === 'FIT_JUDGE') return pick(this.env.GEMINI_FIT_JUDGE_MODEL, this.env.GEMINI_FIT_JUDGE_TEMPERATURE);
    return {};
  }
}
