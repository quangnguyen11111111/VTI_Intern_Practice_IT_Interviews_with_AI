// Tác dụng: Người phán từng yêu cầu JD (FITJ-3): gọi AI FIT_JUDGE_RUNS lần song song trên hồ sơ CV đã bóc tách, kiểm câu
//   trích, lấy trung vị; AI lỗi / cầu dao mở / đầu vào LEXICAL thì trả "không có phán quyết" để FitEngine dùng công thức.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.5)
 * ← Được gọi từ: FitAssessmentService.assess (POST /fit-assessments), SAU buildContext, TRƯỚC FitEngine.compute.
 * judge(): tắt (FIT_JUDGE_ENABLED=false) / CV hoặc JD bóc tách LEXICAL / JD không còn yêu cầu nào kiểm qua CV → mode OFF
 * → cầu dao 'fitJudge' mở → FALLBACK → renderCvForJudge + fitJudgePrompt → FIT_JUDGE_RUNS lần judgeFitOnce song song
 * → < FIT_JUDGE_MIN_RUNS lần đạt → FALLBACK (ghi lỗi cầu dao) → combineJudgeRuns → mode AI.
 * Không log nội dung CV / câu trích / lý do: chỉ số lần gọi, số yêu cầu có phán quyết, thời gian, mã lý do.
 */
import { inject, injectable } from 'tsyringe';
import { AppEnv } from '../../config/env';
import { IAiProvider } from '../../domain/interview/types';
import { logger } from '../../infrastructure/logging/logger';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IFitJudgeMeta, IRequirementJudgment } from '../../models/fit-assessment.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import {
  FIT_JUDGE_PROMPT_VERSION,
  FitJudgeVerdict,
  fitJudgePrompt,
  judgeFitOnce,
  MAX_JUDGE_REQUIREMENTS,
} from '../ai/fit-judge-prompt';
import { combineJudgeRuns, renderCvForJudge } from './requirement-judgment';

/** Số lần gọi mỗi báo cáo (song song) và số lần phải đạt mới dùng phán quyết. */
export const FIT_JUDGE_RUNS = 3;
export const FIT_JUDGE_MIN_RUNS = 2;
export const FIT_JUDGE_OPERATION = 'fitJudge';

export interface FitJudgeOutcome {
  meta: IFitJudgeMeta;
  judgments: IRequirementJudgment[];
}

export interface FitJudgeRequest {
  cv: ICandidateProfile;
  jd: IJobRequirementProfile;
  nameOf: (skillId: string) => string | null;
  /** CV hoặc JD bóc tách LEXICAL (AI đã lỗi lúc tải lên): không phán, giữ công thức. */
  degraded: boolean;
}

const off = (reasonCode: string): FitJudgeOutcome => ({
  meta: { mode: 'OFF', reasonCode, runs: 0, validRuns: 0, promptVersion: null },
  judgments: [],
});

const codeOf = (error: unknown) => {
  const code = (error as { code?: unknown })?.code;
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]{0,59}$/.test(code) ? code : 'AI_JUDGE_FAILED';
};

@injectable()
export class FitRequirementJudge {
  constructor(
    @inject('IAiProvider') private readonly aiProvider: IAiProvider,
    @inject('AppEnv') private readonly env: AppEnv,
    @inject(AiAvailabilityService) private readonly availability: AiAvailabilityService
  ) {}

  isEnabled(): boolean {
    return this.env.FIT_JUDGE_ENABLED && typeof this.aiProvider.extractDocument === 'function';
  }

  /**
   * Phần khoá bộ đệm Fit (FitAssessmentService.inputsHash): null khi tắt; bật thì gồm phiên bản prompt + model + nhiệt
   * độ thật sự dùng (trống = cấu hình chung, cùng quy tắc GeminiAiProvider), đổi bất kỳ thứ nào thì báo cáo tính lại.
   */
  cacheKey(): string | null {
    if (!this.isEnabled()) return null;
    const model = this.env.GEMINI_FIT_JUDGE_MODEL || this.env.GEMINI_MODEL;
    const temperature = this.env.GEMINI_FIT_JUDGE_TEMPERATURE ?? this.env.GEMINI_TEMPERATURE;
    return `${FIT_JUDGE_PROMPT_VERSION}:${model}:t${temperature}`;
  }

  async judge(request: FitJudgeRequest): Promise<FitJudgeOutcome> {
    if (!this.isEnabled()) return off('DISABLED');
    if (request.degraded) return off('DEGRADED_INPUTS');
    // Kỹ năng mềm: CV không chứng minh được (luôn UNVERIFIABLE như công thức), không gửi.
    const requirements = request.jd.requirements
      .filter((r) => r.category !== 'SOFT')
      .slice(0, MAX_JUDGE_REQUIREMENTS)
      .map((r) => ({ id: r.id, text: r.rawLabel ?? r.id, necessity: r.necessity, minYears: r.minYears }));
    if (requirements.length === 0) return off('NO_REQUIREMENTS');

    const started = Date.now();
    const fail = (reasonCode: string, runs: number, validRuns: number): FitJudgeOutcome => {
      logger.warn('fit.judge_failed', { reasonCode, runs, validRuns, durationMs: Date.now() - started, promptVersion: FIT_JUDGE_PROMPT_VERSION });
      return { meta: { mode: 'FALLBACK', reasonCode, runs, validRuns, promptVersion: FIT_JUDGE_PROMPT_VERSION }, judgments: [] };
    };
    if (!(await this.availability.isAvailable(FIT_JUDGE_OPERATION))) return fail('CIRCUIT_OPEN', 0, 0);

    const sections = renderCvForJudge(request.cv, request.nameOf);
    let prompt: ReturnType<typeof fitJudgePrompt>;
    try {
      prompt = fitJudgePrompt({
        jobTitle: request.jd.interviewInsights?.jobTitle ?? request.jd.label ?? null,
        seniority: request.jd.interviewInsights?.seniority ?? null,
        requirements,
        sections,
      });
    } catch (error) {
      return fail(codeOf(error), 0, 0);
    }

    const settled = await Promise.allSettled(
      Array.from({ length: FIT_JUDGE_RUNS }, () => judgeFitOnce(this.aiProvider, prompt))
    );
    const runs = settled.filter((r): r is PromiseFulfilledResult<FitJudgeVerdict[]> => r.status === 'fulfilled').map((r) => r.value);
    if (runs.length < FIT_JUDGE_MIN_RUNS) {
      await this.availability.recordFailure(FIT_JUDGE_OPERATION);
      const firstError = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected')?.reason;
      return fail(codeOf(firstError), FIT_JUDGE_RUNS, runs.length);
    }
    await this.availability.recordSuccess(FIT_JUDGE_OPERATION);

    const judgments = combineJudgeRuns(runs, sections, requirements.map((r) => r.id));
    logger.info('fit.judge_completed', {
      runs: FIT_JUDGE_RUNS,
      validRuns: runs.length,
      judgedCount: judgments.length,
      durationMs: Date.now() - started,
      promptVersion: FIT_JUDGE_PROMPT_VERSION,
    });
    return {
      meta: { mode: 'AI', reasonCode: null, runs: FIT_JUDGE_RUNS, validRuns: runs.length, promptVersion: FIT_JUDGE_PROMPT_VERSION },
      judgments,
    };
  }
}
