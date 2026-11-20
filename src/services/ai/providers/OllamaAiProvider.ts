// Tác dụng: IAiProvider gọi Ollama local (thử nghiệm), timeout dài hơn.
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

// Local CPU-bound inference is far slower than a cloud API; give it a much longer
// budget than the Gemini-tuned defaults instead of failing fast on a model that is
// still mid-generation.
const OLLAMA_RETRY_LIMITS = Object.freeze({ attempts: 2, totalMs: 240000, attemptMs: 180000, baseMs: 250 });

type RequestKind = 'GENERATION' | 'EVALUATION' | 'EXTRACTION';

interface OllamaChatResponse {
  message?: { content?: string };
  done_reason?: string;
  prompt_eval_count?: number;
  eval_count?: number;
}

@injectable()
export class OllamaAiProvider implements IAiProvider {
  constructor(@inject('AppEnv') private readonly env: AppEnv) {}

  private async request(systemInstruction: string, userContent: string, kind: RequestKind) {
    if (this.env.NODE_ENV === 'development') {
      logger.debug('ai.prompt_debug', {
        promptLength: systemInstruction.length + userContent.length,
      });
    }
    const response = await providerRetry(async (signal) => {
      const res = await fetch(`${this.env.OLLAMA_BASE_URL}/api/chat`, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.env.OLLAMA_MODEL,
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userContent },
          ],
          options: {
            temperature: this.env.OLLAMA_TEMPERATURE,
            num_ctx: this.env.OLLAMA_NUM_CTX,
            num_predict: this.env.OLLAMA_MAX_OUTPUT_TOKENS,
          },
        }),
      });
      if (!res.ok) {
        const error = new Error(`Ollama HTTP ${res.status}`) as Error & { status?: number };
        error.status = res.status;
        throw error;
      }
      return (await res.json()) as OllamaChatResponse;
    }, OLLAMA_RETRY_LIMITS);

    if (!response.message?.content || (response.done_reason && response.done_reason !== 'stop')) {
      throw outputError();
    }
    let value: unknown;
    try {
      value = parseProviderJson(response.message.content);
    } catch {
      throw outputError();
    }
    // Smaller instruct models asked for a top-level JSON array sometimes wrap it in a
    // single-key object (e.g. {"questions": [...]}) despite the prompt; unwrap that shape
    // before validation instead of rejecting otherwise-correct output.
    if (kind === 'GENERATION' && value && typeof value === 'object' && !Array.isArray(value)) {
      const obj = value as Record<string, unknown>;
      const keys = Object.keys(obj);
      if (keys.length === 1 && Array.isArray(obj[keys[0]])) {
        value = obj[keys[0]];
      } else if (keys.length > 0 && keys.every((k, i) => k === String(i))) {
        // Model emitted an array-like object ({"0": {...}, "1": {...}}) instead of a real array.
        value = keys.map((k) => obj[k]);
      }
    }
    const audit = validateUsage({
      promptTokenCount: response.prompt_eval_count ?? 0,
      candidatesTokenCount: response.eval_count ?? 0,
      totalTokenCount: 0,
    });
    return { value, audit };
  }

  async generateQuestions(setupData: InterviewSetupPayload) {
    const prompt = generationPrompt(setupData);
    logger.info('ai.generating');
    const { value, audit } = await this.request(prompt.systemInstruction, prompt.userContent, 'GENERATION');
    return { data: validateGeneration(value), audit };
  }

  async evaluateAnswers(questions: EvaluationQuestion[], answers: AnswerPayload[], _systemPrompt?: unknown, context?: EvaluationContext) {
    const prompt = evaluationPrompt(questions, answers, context);
    logger.info('ai.evaluating');
    const { value, audit } = await this.request(prompt.systemInstruction, prompt.userContent, 'EVALUATION');
    return { data: validateEvaluation(value, prompt.questions, prompt.answers), audit };
  }

  async extractDocument(kind: AiDocumentKind, systemInstruction: string, userContent: string) {
    const { value, audit } = await this.request(systemInstruction, userContent, 'EXTRACTION');
    return { data: value, audit };
  }
}
