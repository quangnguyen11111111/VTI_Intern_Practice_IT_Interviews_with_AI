// Tác dụng: Kiểu domain dùng chung: interface `IAiProvider` (generateQuestions, evaluateAnswers,
//   extractDocument tuỳ chọn), DTO câu hỏi/đánh giá.
export interface InterviewSetupPayload {
  jobPosition?: string;
  level?: string;
  techStacks?: string[];
  jdText?: string;
  language?: 'VI' | 'EN';
  secondsPerQuestion?: number;
  strategy?: 'STANDARD' | 'ADAPTIVE';
  fitAssessmentId?: string;
  // Che do luyen tap khi co JD+CV (fitAssessmentId). Mac dinh = FitAssessment.recommendedMode.
  mode?: InterviewPracticeMode;
  // Nguoi dung chon khong xem bao cao do phu hop: bo qua cong acknowledge (khong luu vao phien).
  skipFitReport?: boolean;
  // Chuc danh trich tu JD (hien o phong phong van), chi co khi co fitAssessmentId.
  targetJobTitle?: string;
  // 4.5 (Phase 4): ban chup yeu cau JD luc tao phien. Xoa / sua JD sau do khong anh huong phien nay:
  // cham diem dung ban chup, ket qua truy vet ve dung JD da dung. Phien cu (truoc 4.5) khong co -> tra JD song.
  jdSnapshot?: JdSnapshot;
  // 4.4 (Phase 4): "Luyen chu de nay" — phien uu tien cau hoi thuoc cac ky nang nay (toi da MAX_FOCUS_SKILLS).
  // Chi dung cho luong thu cong (khong kem fitAssessmentId).
  focusSkillIds?: string[];
}

export interface JdSnapshot {
  jobTitle: string | null;
  seniority: string | null;
  mustHaveSkills: string[];
  capturedAt: Date;
}

export type InterviewPracticeMode = 'TARGET' | 'CALIBRATED' | 'GAP_FOCUSED';

export interface LocalizedContent {
  en: string;
  vi: string;
}

export interface AnswerPayload {
  questionId: string;
  candidateAnswer: string;
}

export interface GeneratedQuestion {
  order: number;
  difficulty: string;
  category?: string;
  content: LocalizedContent;
}

export interface EvaluatedAnswer {
  questionId: string;
  feedback: LocalizedContent;
  score: number;
}

export interface EvaluationDimension {
  name: string;
  score: number;
  reasoning: string;
}

export interface LearningPathItem {
  topic: LocalizedContent;
  priority: string;
  suggestion: LocalizedContent;
}

// Trang thai phien phong van. Chuyen trang thai (M1, 25/11/2026: State pattern cu da go, xem ADR 002/003)
// chi xay ra bang cau lenh CAS { status, version } trong transaction, o dung cac ham sau:
//   PENDING     -> GENERATING   InterviewWorkflowService.generateQuestions
//   GENERATING  -> IN_PROGRESS  InterviewOperationProcessor.commitGeneratedQuestions
//   IN_PROGRESS -> EVALUATING   InterviewWorkflowService.submitAnswers / ConversationService.answerTurn (luot cuoi)
//   EVALUATING  -> COMPLETED    InterviewOperationProcessor.commitEvaluation
//   GENERATING / EVALUATING -> FAILED   InterviewOperationProcessor.handleProviderFailure (het luot thu)
//   FAILED (failedStage EVALUATION) -> EVALUATING   InterviewWorkflowService.retryEvaluation (C1)
//   PENDING / IN_PROGRESS -> ABANDONED   InterviewAbandonmentService.abandon (nguoi dung bo phien) /
//                                        expireInactive (job INTERVIEW_INACTIVITY_SWEEP, qua lau khong hoat dong) (M2)
//   IN_PROGRESS -> EVALUATING   InterviewAbandonmentService.abandon voi evaluateAnswered (ket thuc som, cham phan da tra loi)
export type InterviewStatus =
  | 'PENDING'
  | 'GENERATING'
  | 'IN_PROGRESS'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'FAILED'
  // M2: phien bo do (nguoi dung bam "Bo phien" hoac qua INTERVIEW_INACTIVITY_HOURS khong hoat dong). Trang thai cuoi,
  // khong co diem, khong vao analytics, khong mo lai duoc.
  | 'ABANDONED';

// C1: diem so bo khi AI khong cham duoc (0 token, tinh tu do phu y chinh). KHONG phai diem chinh thuc:
// khong vao analytics, khong co nhan xet; cham lai bang AI thanh cong thi bi xoa.
export interface ProvisionalEvaluationItem {
  questionId: string;
  // 0-10 = round(coverage x 10) cua AnswerAssessor; cau bo trong = 0.
  score: number;
  quality: 'STRONG' | 'OK' | 'WEAK' | 'SKIPPED';
  // So y chinh chua duoc nhac toi (chi so luong, khong lo nhan y chinh = dap an).
  missingKeyPoints: number;
}
// SCORE-1 (ADR 006): co kiem cheo diem AI voi do phu y chinh 0 token (services/interview/score-cross-check.ts).
export type ScoreCheckFlag = 'AI_HIGH_NO_KEY_POINTS' | 'AI_LOW_ALL_KEY_POINTS';
export interface ProvisionalEvaluation {
  overallScore: number;
  items: ProvisionalEvaluationItem[];
  computedAt: Date;
}

export interface EvaluationResult {
  evaluations: EvaluatedAnswer[];
  overallScore: number;
  dimensions: EvaluationDimension[];
  learningPath: LearningPathItem[];
}

// P5-3 (15/12/2026): phan AI tra ve khi cham; learningPath do code dung sau (services/interview/learning-path.ts).
export type AiEvaluationOutput = Omit<EvaluationResult, 'learningPath'> & { learningPath?: LearningPathItem[] };

export interface AiUsageMetadata {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
}

export interface SystemPromptContext {
  content: string;
  promptId: string;
  version: number;
  language: 'EN' | 'VI';
}

// INTERVIEW_PROBE: mot cau hoi noi tiep ngan cho phien hoi thoai (output rat nho).
// INTERVIEW_CLARIFY (CLARIFY-1): tra loi cau ung vien hoi lai ve cau hoi (lam ro, khong dua dap an; output rat nho).
// INTERVIEW_RELEVANCE (REDIRECT-1): AI phan loai cau tra loi co dung chu de cau hoi khong (chi mot nhan).
// INTERVIEW_CLOSING (CLOSE-1): tra loi cau hoi cua ung vien o cau ket, chi dua vao thong tin JD.
export type AiDocumentKind =
  | 'CV'
  | 'JD'
  | 'QUESTION_DRAFT'
  | 'QUESTION_REVIEW'
  | 'CV_REWRITE'
  | 'INTERVIEW_PERSONALIZE'
  | 'INTERVIEW_PROBE'
  | 'INTERVIEW_CLARIFY'
  | 'INTERVIEW_RELEVANCE'
  | 'INTERVIEW_CLOSING';

export interface IAiProvider {
  generateQuestions(
    setupData: InterviewSetupPayload,
    systemPrompt?: SystemPromptContext
  ): Promise<{
    data: GeneratedQuestion[];
    audit: AiUsageMetadata;
  }>;

  evaluateAnswers(
    questions: any[],
    answers: AnswerPayload[],
    systemPrompt?: SystemPromptContext,
    // Tom tat vi tri (phien JD+CV) + ngon ngu nhan xet — xem EvaluationContext trong prompt-security.ts.
    context?: { position?: string | null; seniority?: string | null; mustHaveSkills?: string[]; feedbackLanguage?: 'VI' | 'EN' | null }
  ): Promise<{
    data: AiEvaluationOutput;
    audit: AiUsageMetadata;
  }>;

  /** Structured extraction for intake (P1-5/P1-6): turns sanitized JD/CV text into
   * the fields validated by cvExtractionSchema / jdExtractionSchema. Optional so
   * existing providers/tests that only cover question generation keep compiling. */
  extractDocument?(
    kind: AiDocumentKind,
    systemInstruction: string,
    userContent: string
  ): Promise<{
    data: unknown;
    audit: AiUsageMetadata;
  }>;
}
