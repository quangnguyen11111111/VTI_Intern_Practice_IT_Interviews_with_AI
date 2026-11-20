// Tác dụng: Kiểu dữ liệu blueprint phỏng vấn (ma trận độ khó, hạn mức theo loại câu).
export type InterviewBlueprintStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface DifficultyMatrix {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export type TypeQuota = Partial<
  Record<'THEORY' | 'PRACTICAL' | 'PROJECT' | 'SCENARIO' | 'SYSTEM_DESIGN' | 'DEBUG' | 'MCQ' | 'DISCOVERY', number>
>;

export interface QuestionMix {
  verifyClaimed: number;
  probeGap: number;
  cvGrounded: number;
}

export interface InterviewBlueprint {
  _id: string;
  name: string;
  roleId: string;
  levelId: string;
  status: InterviewBlueprintStatus;
  questionCount: number;
  difficultyMatrix: DifficultyMatrix;
  typeQuota: TypeQuota;
  minTechCoverage: number;
  recencyCooldownSessions: number;
  probeBudget: number;
  questionMix: QuestionMix | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BlueprintPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface GetBlueprintParams {
  page?: number;
  limit?: number;
  status?: InterviewBlueprintStatus;
  roleId?: string;
  levelId?: string;
}

export interface BlueprintFormValues {
  name: string;
  roleId: string;
  levelId: string;
  questionCount: number;
  difficultyMatrix: DifficultyMatrix;
  typeQuota: TypeQuota;
  minTechCoverage: number;
  recencyCooldownSessions: number;
  probeBudget: number;
  questionMix: QuestionMix | null;
}

export const emptyBlueprintForm = (): BlueprintFormValues => ({
  name: '',
  roleId: '',
  levelId: '',
  questionCount: 5,
  difficultyMatrix: { 1: 0, 2: 2, 3: 2, 4: 1, 5: 0 },
  typeQuota: {},
  minTechCoverage: 0,
  recencyCooldownSessions: 3,
  probeBudget: 2,
  questionMix: null,
});

export const toBlueprintForm = (item: InterviewBlueprint): BlueprintFormValues => ({
  name: item.name,
  roleId: item.roleId,
  levelId: item.levelId,
  questionCount: item.questionCount,
  difficultyMatrix: item.difficultyMatrix,
  typeQuota: item.typeQuota,
  minTechCoverage: item.minTechCoverage,
  recencyCooldownSessions: item.recencyCooldownSessions,
  probeBudget: item.probeBudget,
  questionMix: item.questionMix,
});

export const difficultyMatrixTotal = (matrix: DifficultyMatrix): number =>
  matrix[1] + matrix[2] + matrix[3] + matrix[4] + matrix[5];
