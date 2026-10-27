import { createHash } from 'node:crypto';
import { inject, injectable } from 'tsyringe';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { AppEnv } from '../../../config/env';
import { logger } from '../../../infrastructure/logging/logger';
import { IAiProvider, InterviewSetupPayload, AnswerPayload } from '../../../domain/interview/types';
import {
  EvaluationQuestion,
  generationPrompt,
  evaluationPrompt,
  parseProviderJson,
  validateGeneration,
  validateEvaluation,
  validateUsage,
  outputError,
} from '../prompt-security';
import { providerRetry } from '../provider-retry';

type RequestKind = 'GENERATION' | 'EVALUATION' | 'EXTRACTION';

@injectable()
export class GeminiAiProvider implements IAiProvider {
  private readonly genAI: GoogleGenerativeAI;

  constructor(@inject('AppEnv') private readonly env: AppEnv) {
    this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  }

  private maxOutputTokensFor(kind: RequestKind): number {
    switch (kind) {
      case 'GENERATION':
        return this.env.GEMINI_MAX_OUTPUT_TOKENS_GENERATION;
      case 'EVALUATION':
        return this.env.GEMINI_MAX_OUTPUT_TOKENS_EVALUATION;
      case 'EXTRACTION':
        return this.env.GEMINI_MAX_OUTPUT_TOKENS_EXTRACTION;
    }
  }

  private async request(systemInstruction: string, userContent: string, kind: RequestKind) {
    // Dev-only visibility into prompt size without ever writing prompt content to a log sink.
    if (this.env.NODE_ENV === 'development') {
      logger.debug('ai.prompt_debug', {
        promptLength: systemInstruction.length + userContent.length,
        promptHash: createHash('sha256').update(systemInstruction).update(userContent).digest('hex'),
      });
    }
    const model = this.genAI.getGenerativeModel({
      model: this.env.GEMINI_MODEL,
      systemInstruction,
      generationConfig: {
        temperature: this.env.GEMINI_TEMPERATURE,
        responseMimeType: 'application/json',
        maxOutputTokens: this.maxOutputTokensFor(kind),
      },
    });
    const result = await providerRetry(
      (signal) => model.generateContent({
        contents: [{ role: 'user', parts: [{ text: userContent }] }],
      }, { signal }),
    );
    if (
      result.response.promptFeedback?.blockReason ||
      result.response.candidates?.length !== 1 ||
      result.response.candidates[0].finishReason !== 'STOP'
    ) {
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

  async evaluateAnswers(questions: EvaluationQuestion[], answers: AnswerPayload[]) {
    const prompt = evaluationPrompt(questions, answers);
    logger.info('ai.evaluating');
    const { value, audit } = await this.request(prompt.systemInstruction, prompt.userContent, 'EVALUATION');
    return { data: validateEvaluation(value, prompt.questions, prompt.answers), audit };
  }

  async extractDocument(kind: 'CV' | 'JD', systemInstruction: string, userContent: string) {
    const { value, audit } = await this.request(systemInstruction, userContent, 'EXTRACTION');
    return { data: value, audit };
  }
}
