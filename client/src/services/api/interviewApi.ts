// Tác dụng: API phỏng vấn: tạo phiên, generate, turns, transcribe, progress, submit, history,
//   analytics, setup-suggestion; kiểu dữ liệu phiên.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { authenticatedFetch, request } from '../../auth/apiClient';
import type { InterviewPracticeMode } from '../../types/intake';
import { fileNameForMime } from '../../features/InterviewRoom/voice/voiceSupport';
import { getLanguage } from '../../i18n/languageStore';
import { localizeError } from '../../i18n/errorMessages';

export interface BaseEntity {
  _id: string;
  code: string;
  name: string;
}

export interface InterviewSetupPayload {
  jobPosition: string; // role ID
  level: string; // level ID
  techStacks: string[]; // array of technology IDs
  language?: 'VI' | 'EN';
  secondsPerQuestion?: number;
  strategy?: 'STANDARD' | 'ADAPTIVE';
  fitAssessmentId?: string;
  mode?: InterviewPracticeMode;
  /** Nguoi dung tat bao cao do phu hop: backend bo qua buoc xac nhan da doc bao cao. */
  skipFitReport?: boolean;
  /** 4.4: "Luyen chu de nay" — ky nang trong tam (SkillNode id), chi luong thu cong. */
  focusSkillIds?: string[];
}

// 4.4: chu de yeu cua mot phien da cham xong (GET /interviews/:id/practice-topics).
export interface PracticeTopicAlternative {
  skillId: string;
  name: { en: string; vi: string };
  availableQuestions: number;
}
export interface PracticeTopic extends PracticeTopicAlternative {
  averageScore: number;
  questionCount: number;
  practiceable: boolean;
  alternatives: PracticeTopicAlternative[];
}
// 4.4: diem chu de trong tam qua cac lan luyen (GET /interviews/:id/topic-progress).
export interface TopicProgressPoint {
  sessionId: string;
  date: string;
  averageScore: number;
  questionCount: number;
  focused: boolean;
  current: boolean;
}
export interface TopicProgress {
  skillId: string;
  name: { en: string; vi: string };
  points: TopicProgressPoint[];
  currentScore: number | null;
  previousScore: number | null;
  delta: number | null;
}

export interface PracticeTopicsResult {
  topics: PracticeTopic[];
  setup: {
    jobPosition?: string;
    level?: string;
    techStacks: string[];
    language?: 'VI' | 'EN';
    secondsPerQuestion?: number;
  };
}

export interface InterviewSetupSuggestion {
  roleId: string | null;
  levelId: string | null;
  technologyIds: string[];
  // TECH-2: cong nghe JD can ma CV chua co (de ghi nhan "CV chưa có"); server cu khong tra truong nay.
  missingInCvTechnologyIds?: string[];
  // MATCH-4: câu hỏi sẽ dựa trên bản CV theo JD người dùng đã sửa; server cũ không trả trường này.
  usesEditedCv?: boolean;
  recommendedMode: InterviewPracticeMode;
  jobTitle: string | null;
}

export type InterviewHistoryStatus =
  | 'PENDING'
  | 'GENERATING'
  | 'IN_PROGRESS'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'FAILED'
  // M2: phien bo do (nguoi dung bo hoac qua lau khong hoat dong).
  | 'ABANDONED';

export interface InterviewHistoryQuery {
  page?: number;
  limit?: number;
  role?: string;
  level?: string;
  technology?: string;
  status?: InterviewHistoryStatus;
  from?: string;
  to?: string;
  sort?: 'newest' | 'oldest';
}

export interface InterviewHistoryItem {
  sessionId: string;
  role?: string;
  level?: string;
  technologies: string[];
  score: number | null;
  status: InterviewHistoryStatus;
  // C1: phien FAILED do cham diem (EVALUATION) van mo duoc de xem va cham lai.
  failedStage?: 'GENERATION' | 'EVALUATION' | null;
  // M2: USER = nguoi dung bo phien, INACTIVE = he thong dong vi qua lau khong hoat dong.
  abandonReason?: 'USER' | 'INACTIVE' | null;
  // M2: ket thuc som, chi cham phan da tra loi.
  endedEarly?: boolean;
  createdAt: string;
  updatedAt: string;
}

// M2: ket qua bo phien / ket thuc som.
export interface AbandonSessionResult {
  status: 'ABANDONED' | 'EVALUATING';
  version: number;
  endedEarly: boolean;
  operationId?: string;
  replayed: boolean;
}

export interface InterviewHistoryResult {
  items: InterviewHistoryItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface InterviewSessionData {
  _id: string;
  status?: string;
  // include other fields as needed
}

export interface InterviewAnalyticsQuery {
  role?: string;
  level?: string;
  technology?: string;
  from?: string;
  to?: string;
}

export interface InterviewAnalyticsDimension {
  name: string;
  score: number | null;
}

export interface InterviewAnalyticsSeriesPoint {
  date: string;
  overallScore: number;
  dimensions: InterviewAnalyticsDimension[];
}

export interface InterviewAnalyticsResult {
  summary: {
    totalCompleted: number;
    averageOverallScore: number | null;
    dimensions: InterviewAnalyticsDimension[];
  };
  series: InterviewAnalyticsSeriesPoint[];
}

const extractArrayData = (json: any, key: string): BaseEntity[] => {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.[key])) return json[key];
  if (Array.isArray(json?.items)) return json.items;

  if (json?.data) {
    if (Array.isArray(json.data)) return json.data;
    if (json.data[key] && Array.isArray(json.data[key])) {
      return json.data[key];
    }
    if (json.data.items && Array.isArray(json.data.items)) {
      return json.data.items;
    }
  }

  return [];
};

// Phien hoi thoai: ket qua mot luot tra loi (POST interviews/:id/turns).
// CLARIFY (CLARIFY-1): ung vien hoi lai ve cau hoi, nguoi phong van lam ro; cau hien tai giu nguyen.
export type TurnAction = 'FOLLOW_UP' | 'NEXT' | 'CLOSING' | 'FINISH' | 'CLARIFY';

export interface ClarificationView {
  ask: string;
  reply: { en: string; vi: string };
  // CLARIFIED = da lam ro, DECLINED = xin dap an / goi y nen tu choi, LIMIT = het luot hoi lai.
  // REDIRECT-1: REDIRECTED = cau tra loi lac de, nguoi phong van keo lai ve cau hoi (ask = cau tra loi lac de).
  outcome: 'CLARIFIED' | 'DECLINED' | 'LIMIT' | 'REDIRECTED';
  // AUTO = server tu nhan ra (co the nhan nham -> "Gui lai nhu cau tra loi"); EXPLICIT = bam nut "Hoi lai".
  trigger: 'AUTO' | 'EXPLICIT';
  at: string;
}

// AUTO = server tu nhan ra cau hoi lai; ANSWER = chac chan la cau tra loi; CLARIFY = bam nut "Hoi lai".
export type TurnIntent = 'AUTO' | 'ANSWER' | 'CLARIFY';

export interface ConversationSummary {
  stage: 'MAIN' | 'CLOSING' | 'DONE';
  currentQuestionId: string | null;
  mainAsked: number;
  mainTotal: number;
  followUpsUsed: number;
  followUpsMax: number;
  clarificationsUsed?: number;
  clarificationsMax?: number;
  clarificationsPerQuestion?: number;
}

export interface TurnResponse {
  action: TurnAction;
  replayed: boolean;
  status: 'IN_PROGRESS' | 'EVALUATING' | string;
  version: number;
  conversation: ConversationSummary | null;
  nextQuestion: any | null;
  clarification?: ClarificationView | null;
  // CLOSE-1: chi o luot cau ket (FINISH): loi cuoi cua nguoi phong van (tra loi cau hoi cua ung vien + chao ket).
  closingReply?: { en: string; vi: string } | null;
}

export interface TurnAnswerInput {
  expectedVersion: number;
  questionId: string;
  candidateAnswer?: string;
  skipped?: boolean;
  // P4-21: cach nhap cau tra loi.
  inputMode?: AnswerInputMode;
  intent?: TurnIntent;
}

export type AnswerInputMode = 'TEXT' | 'VOICE' | 'MIXED';

export interface TranscribeInput {
  audio: Blob;
  questionId: string;
  language: 'VI' | 'EN';
  durationMs: number;
}

export interface TranscribeResult {
  transcript: string;
  language: 'VI' | 'EN';
  provider: string;
  truncated: boolean;
}

const operationKey = (
  sessionId: string,
  action: 'generate' | 'submit' | `turn:${string}` | `retry-evaluation:${number}` | `abandon:${number}:${string}`
): string => {
  const storageKey = `interview_${sessionId}_${action}_idempotency_key`;
  const existing = sessionStorage.getItem(storageKey);

  if (existing) return existing;

  const created = crypto.randomUUID();
  sessionStorage.setItem(storageKey, created);

  return created;
};

const buildAnalyticsQuery = (
  query: InterviewAnalyticsQuery
): string => {
  const params = new URLSearchParams();

  Object.entries(query).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });

  const serialized = params.toString();

  return serialized ? `?${serialized}` : '';
};

export const interviewApi = {
  /**
   * Fetch all Roles (Job Positions)
   */
  fetchRoles: async (): Promise<BaseEntity[]> => {
    try {
      const json = await request<any>('roles?limit=1000');
      return extractArrayData(json, 'roles');
    } catch (error) {
      console.error('Failed to fetch roles:', error);
      return [];
    }
  },

  /**
   * Fetch all Levels
   */
  fetchLevels: async (): Promise<BaseEntity[]> => {
    try {
      const json = await request<any>('levels?limit=1000');
      return extractArrayData(json, 'levels');
    } catch (error) {
      console.error('Failed to fetch levels:', error);
      return [];
    }
  },

  /**
   * Fetch all Technologies, optionally filtered by role
   */
  fetchTechnologies: async (
    roleId?: string
  ): Promise<BaseEntity[]> => {
    try {
      const path = roleId
        ? `technologies?limit=1000&roleId=${encodeURIComponent(roleId)}`
        : 'technologies?limit=1000';

      const json = await request<any>(path);

      return extractArrayData(json, 'technologies');
    } catch (error) {
      console.error('Failed to fetch technologies:', error);
      return [];
    }
  },

  /**
   * Goi y chuc danh/trinh do/cong nghe/che do tu JD+CV (Buoc 4).
   */
  fetchSetupSuggestion: async (
    fitAssessmentId: string
  ): Promise<InterviewSetupSuggestion | null> => {
    try {
      return await request<InterviewSetupSuggestion>(
        `interviews/setup-suggestion?fitAssessmentId=${encodeURIComponent(fitAssessmentId)}`
      );
    } catch (error) {
      console.error('Failed to fetch setup suggestion:', error);
      return null;
    }
  },

  /**
   * Submit interview setup configuration
   */
  setupInterview: async (
    payload: InterviewSetupPayload
  ): Promise<InterviewSessionData> => {
    // Mac dinh: phong van hoi thoai theo luot (ADAPTIVE) — cau sau do cau tra loi truoc quyet dinh.
    return request<InterviewSessionData>('interviews', {
      method: 'POST',
      body: JSON.stringify({ strategy: 'ADAPTIVE', ...payload }),
    });
  },

  /**
   * 4.4: chu de yeu cua phien da cham xong (nut "Luyen chu de nay").
   */
  fetchTopicProgress: async (sessionId: string): Promise<{ topics: TopicProgress[] }> => {
    return request<{ topics: TopicProgress[] }>(`interviews/${sessionId}/topic-progress`);
  },

  fetchPracticeTopics: async (sessionId: string): Promise<PracticeTopicsResult> => {
    return request<PracticeTopicsResult>(`interviews/${sessionId}/practice-topics`);
  },

  /**
   * Upload JD file for interview setup
   */
  uploadJdInterview: async (
    payload: FormData
  ): Promise<InterviewSessionData> => {
    if (!payload.has('strategy')) payload.append('strategy', 'ADAPTIVE');
    const response = await authenticatedFetch(
      'interviews/generate-from-jd',
      {
        method: 'POST',
        body: payload,
      }
    );

    if (!response.ok) {
      const errorData = await response
        .json()
        .catch(() => ({}));

      // F-13: dich theo code va ngon ngu giao dien.
      throw Object.assign(new Error(localizeError(errorData.code, errorData.message, getLanguage())), {
        status: response.status,
        code: errorData.code,
        serverMessage: errorData.message,
      });
    }

    const body = await response.json();

    return body.data;
  },

  /**
   * Fetch current-user interview history.
   */
  fetchInterviewHistory: async (
    query: InterviewHistoryQuery = {}
  ): Promise<InterviewHistoryResult> => {
    const params = new URLSearchParams();

    if (query.page !== undefined) {
      params.set('page', String(query.page));
    }

    if (query.limit !== undefined) {
      params.set('limit', String(query.limit));
    }

    if (query.role) {
      params.set('role', query.role);
    }

    if (query.level) {
      params.set('level', query.level);
    }

    if (query.technology) {
      params.set('technology', query.technology);
    }

    if (query.status) {
      params.set('status', query.status);
    }

    if (query.from) {
      params.set('from', query.from);
    }

    if (query.to) {
      params.set('to', query.to);
    }

    if (query.sort) {
      params.set('sort', query.sort);
    }

    const suffix = params.toString()
      ? `?${params.toString()}`
      : '';

    return request<InterviewHistoryResult>(
      `interviews/history${suffix}`
    );
  },

  /**
   * Fetch an existing interview session by ID
   */
  fetchInterviewSession: async (
    sessionId: string
  ): Promise<any> => {
    return request<any>(
      `interviews/${sessionId}?t=${Date.now()}`,
      {
        cache: 'no-store',
      }
    );
  },

  /**
   * Save interview progress
   */
  saveInterviewProgress: async (
    sessionId: string,
    expectedVersion: number,
    answers: any[]
  ): Promise<any> => {
    return request<any>(
      `interviews/${sessionId}/progress`,
      {
        method: 'POST',
        body: JSON.stringify({
          expectedVersion,
          answers,
        }),
      }
    );
  },

  /**
   * Generate interview questions for a session
   */
  generateQuestions: async (
    sessionId: string
  ): Promise<any> => {
    return request<any>(
      `interviews/${sessionId}/generate`,
      {
        method: 'POST',
        headers: {
          'Idempotency-Key': operationKey(
            sessionId,
            'generate'
          ),
        },
      }
    );
  },

  /**
   * Submit interview answers
   */
  submitInterview: async (
    sessionId: string,
    expectedVersion: number,
    answers: any[]
  ): Promise<any> => {
    return request<any>(
      `interviews/${sessionId}/submit`,
      {
        method: 'POST',
        headers: {
          'Idempotency-Key': operationKey(
            sessionId,
            'submit'
          ),
        },
        body: JSON.stringify({
          expectedVersion,
          answers,
        }),
      }
    );
  },

  /**
   * C1: cham lai phien bi loi o buoc cham diem bang chinh ban nop cu (khong gui lai cau tra loi).
   * Khoa chong trung gan voi version hien tai: bam lai khi mat mang dung lai khoa cu (khong tao lenh thu hai);
   * lan cham lai sau mot lan loi moi (version da tang) tu sinh khoa moi.
   */
  retryEvaluation: async (sessionId: string, expectedVersion: number): Promise<any> => {
    return request<any>(`interviews/${sessionId}/evaluation/retry`, {
      method: 'POST',
      headers: {
        'Idempotency-Key': operationKey(sessionId, `retry-evaluation:${expectedVersion}`),
      },
      body: JSON.stringify({ expectedVersion }),
    });
  },

  /**
   * M2: bo phien (ABANDONED) hoac ket thuc som va cham phan da tra loi (evaluateAnswered).
   * Khoa chong trung gan voi version + lua chon: bam lai khi mat mang khong tao lenh thu hai.
   */
  abandonSession: async (
    sessionId: string,
    expectedVersion: number,
    evaluateAnswered: boolean
  ): Promise<AbandonSessionResult> => {
    return request<AbandonSessionResult>(`interviews/${sessionId}/abandon`, {
      method: 'POST',
      headers: {
        'Idempotency-Key': operationKey(sessionId, `abandon:${expectedVersion}:${evaluateAnswered ? 'evaluate' : 'drop'}`),
      },
      body: JSON.stringify({ expectedVersion, evaluateAnswered }),
    });
  },

  /**
   * Phien hoi thoai: tra loi luot hien tai, nhan ngay cau hoi tiep theo.
   * Idempotency-Key gan voi tung cau hoi, nen gui lai (mat mang) khong tao luot trung.
   */
  answerTurn: async (
    sessionId: string,
    input: TurnAnswerInput
  ): Promise<TurnResponse> => {
    const body: Record<string, unknown> = {
      expectedVersion: input.expectedVersion,
      questionId: input.questionId,
    };
    if (input.skipped) body.skipped = true;
    else body.candidateAnswer = input.candidateAnswer ?? '';
    if (input.inputMode) body.inputMode = input.inputMode;
    if (input.intent && input.intent !== 'AUTO') body.intent = input.intent;
    return request<TurnResponse>(
      `interviews/${sessionId}/turns`,
      {
        method: 'POST',
        headers: {
          // CLARIFY-1: mot cau co the gui nhieu lan (hoi lai roi moi tra loi) -> khoa theo (cau, version); gui lai cung
          // version (mat mang) van dung lai khoa cu nen khong tao luot trung.
          'Idempotency-Key': operationKey(sessionId, `turn:${input.questionId}:${input.expectedVersion}`),
        },
        body: JSON.stringify(body),
      }
    );
  },

  /**
   * P4-21: gui ban ghi am cua cau hien tai de chuyen thanh chu. Khong doi trang thai phien.
   * Loi nem ra co dang { message, status, code } (vd code STT_UNAVAILABLE de an nut mic).
   */
  transcribe: async (sessionId: string, input: TranscribeInput): Promise<TranscribeResult> => {
    const form = new FormData();
    form.append('questionId', input.questionId);
    form.append('language', input.language);
    form.append('durationMs', String(Math.round(input.durationMs)));
    form.append('audio', input.audio, fileNameForMime(input.audio.type));
    const response = await authenticatedFetch(`interviews/${sessionId}/transcribe`, { method: 'POST', body: form });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      // F-13: giu serverMessage + code de useVoiceAnswer dich theo ngon ngu cua phong phong van.
      throw Object.assign(new Error(localizeError(payload.code, payload.message, getLanguage())), {
        status: response.status,
        code: payload.code,
        serverMessage: payload.message,
      });
    }
    return payload.data as TranscribeResult;
  },

  /**
   * Fetch current-user interview analytics.
   */
  getAnalytics: async (
    query: InterviewAnalyticsQuery
  ): Promise<InterviewAnalyticsResult> => {
    return request<InterviewAnalyticsResult>(
      `interviews/analytics${buildAnalyticsQuery(query)}`
    );
  },
};