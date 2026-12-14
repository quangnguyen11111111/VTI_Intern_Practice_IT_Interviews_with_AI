// Tác dụng: AI giả trả lời theo kịch bản định sẵn, dùng thay Gemini trong test.
import {
  AiDocumentKind,
  AiUsageMetadata,
  AnswerPayload,
  EvaluationResult,
  GeneratedQuestion,
  IAiProvider,
  InterviewSetupPayload
} from '../../src/domain/interview/types';

export class ControllableBarrier {
  private releaseBarrier!: () => void;
  readonly reached: Promise<void>;
  readonly wait: Promise<void>;

  constructor() {
    let markReached!: () => void;
    this.reached = new Promise((resolve) => { markReached = resolve; });
    this.wait = new Promise((resolve) => { this.releaseBarrier = resolve; });
    this.markReached = markReached;
  }

  private readonly markReached: () => void;

  async hold(): Promise<void> {
    this.markReached();
    await this.wait;
  }

  release(): void {
    this.releaseBarrier();
  }
}

type ProviderResult<T> = { data: T; audit: AiUsageMetadata };
type GenerateOutcome =
  | ProviderResult<GeneratedQuestion[]>
  | Error
  | ((setup: InterviewSetupPayload) => ProviderResult<GeneratedQuestion[]> | Promise<ProviderResult<GeneratedQuestion[]>>);
type EvaluateOutcome =
  | ProviderResult<EvaluationResult>
  | Error
  | ((questions: any[], answers: AnswerPayload[]) => ProviderResult<EvaluationResult> | Promise<ProviderResult<EvaluationResult>>);

export const generationUsage: AiUsageMetadata = {
  promptTokenCount: 10,
  candidatesTokenCount: 50,
  totalTokenCount: 60
};

export const evaluationUsage: AiUsageMetadata = {
  promptTokenCount: 20,
  candidatesTokenCount: 70,
  totalTokenCount: 90
};

export const validQuestions = (): GeneratedQuestion[] => Array.from({ length: 5 }, (_, index) => ({
  order: index + 1,
  difficulty: index < 2 ? 'Easy' : index < 4 ? 'Medium' : 'Hard',
  category: `category-${index + 1}`,
  content: { en: `Question ${index + 1}`, vi: `Câu hỏi ${index + 1}` }
}));

export const validEvaluation = (questions: any[]): EvaluationResult => ({
  evaluations: questions.map((question, index) => ({
    questionId: question._id?.toString() || question.id,
    feedback: { en: `Feedback ${index + 1}`, vi: `Nhận xét ${index + 1}` },
    // 8,7,6,8,7,6... (trung binh ~7) de khop voi 4 chieu ben duoi (~7,45): tu H2, 4 chieu lech diem tong
    // qua 1,5 thi output bi coi la mau thuan (domain/interview/scoring.ts).
    score: 8 - (index % 3)
  })),
  overallScore: 0,
  dimensions: [
    { name: 'TECHNICAL_ACCURACY', score: 8, reasoning: 'Accurate answers' },
    { name: 'PROBLEM_SOLVING', score: 7, reasoning: 'Sound approach' },
    { name: 'COMMUNICATION', score: 9, reasoning: 'Clear explanations' },
    { name: 'PRACTICAL_APPLICATION', score: 6, reasoning: 'Useful examples' }
  ],
  learningPath: [{
    topic: { en: 'Concurrency', vi: 'Tương tranh' },
    priority: 'High',
    suggestion: { en: 'Practise race tests', vi: 'Thực hành kiểm thử race' }
  }]
});

export const probeUsage: AiUsageMetadata = {
  promptTokenCount: 15,
  candidatesTokenCount: 25,
  totalTokenCount: 40
};

type ProbeOutcome = ProviderResult<unknown> | Error;

export class ScriptedAiProvider implements IAiProvider {
  generateCalls = 0;
  evaluateCalls = 0;
  probeCalls = 0;
  clarifyCalls = 0;
  // CLARIFY-1: noi dung nguoi dung cuoi cung gui cho AI lam ro (de test kiem khong gui y chinh).
  lastClarifyContent = '';

  constructor(
    private readonly generateOutcomes: GenerateOutcome[] = [],
    private readonly evaluateOutcomes: EvaluateOutcome[] = [],
    private readonly probeOutcomes: ProbeOutcome[] = [],
    private readonly clarifyOutcomes: ProbeOutcome[] = [],
    // REDIRECT-1: ket qua kiem tra lac de; het kich ban -> ON_TOPIC (khong keo lai, giu hanh vi cac test cu).
    private readonly relevanceOutcomes: ProbeOutcome[] = [],
    // CLOSE-1: tra loi cau hoi cuoi buoi; het kich ban -> loi (roi ve cau mau, giu hanh vi cac test cu).
    private readonly closingOutcomes: ProbeOutcome[] = []
  ) {}

  relevanceCalls = 0;
  closingCalls = 0;
  lastClosingContent = '';

  // Chi ho tro INTERVIEW_PROBE (cau hoi noi tiep cua phien hoi thoai); kind khac nem loi
  // (provider khong ho tro) de cac luong ca nhan hoa roi ve cau mau nhu truoc.
  async extractDocument(kind: AiDocumentKind, _system = '', userContent = ''): Promise<ProviderResult<unknown>> {
    if (kind === 'INTERVIEW_CLOSING') {
      this.closingCalls += 1;
      this.lastClosingContent = userContent;
      const outcome = this.closingOutcomes.shift() ?? new Error('closing not scripted');
      if (outcome instanceof Error) throw outcome;
      return outcome;
    }
    if (kind === 'INTERVIEW_RELEVANCE') {
      this.relevanceCalls += 1;
      const outcome = this.relevanceOutcomes.shift() ?? { data: { verdict: 'ON_TOPIC' }, audit: probeUsage };
      if (outcome instanceof Error) throw outcome;
      return outcome;
    }
    if (kind === 'INTERVIEW_CLARIFY') {
      this.clarifyCalls += 1;
      this.lastClarifyContent = userContent;
      const outcome = this.clarifyOutcomes.shift() ?? {
        data: {
          type: 'CLARIFY',
          reply: {
            en: 'Scripted clarify: I mean your own approach, answer with your understanding.',
            vi: 'Làm rõ: mình hỏi cách bạn tự tiếp cận, bạn cứ trả lời theo hiểu biết của mình.',
          },
        },
        audit: probeUsage
      };
      if (outcome instanceof Error) throw outcome;
      return outcome;
    }
    if (kind !== 'INTERVIEW_PROBE') throw new Error(`ScriptedAiProvider does not support ${kind}`);
    this.probeCalls += 1;
    const outcome = this.probeOutcomes.shift() ?? {
      data: { content: { en: 'Scripted probe: give a concrete example?', vi: 'Câu hỏi nối tiếp: cho ví dụ cụ thể?' } },
      audit: probeUsage
    };
    if (outcome instanceof Error) throw outcome;
    return outcome;
  }

  async generateQuestions(setup: InterviewSetupPayload): Promise<ProviderResult<GeneratedQuestion[]>> {
    this.generateCalls += 1;
    const outcome = this.generateOutcomes.shift() ?? { data: validQuestions(), audit: generationUsage };
    if (outcome instanceof Error) throw outcome;
    return typeof outcome === 'function' ? outcome(setup) : outcome;
  }

  async evaluateAnswers(
    questions: any[],
    answers: AnswerPayload[]
  ): Promise<ProviderResult<EvaluationResult>> {
    this.evaluateCalls += 1;
    const outcome = this.evaluateOutcomes.shift() ?? {
      data: validEvaluation(questions),
      audit: evaluationUsage
    };
    if (outcome instanceof Error) throw outcome;
    return typeof outcome === 'function' ? outcome(questions, answers) : outcome;
  }
}
