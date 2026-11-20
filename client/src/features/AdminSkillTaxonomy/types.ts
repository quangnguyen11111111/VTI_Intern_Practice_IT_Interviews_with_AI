// Tác dụng: Kiểu dữ liệu kỹ năng trong cây kỹ năng.
export type SkillNodeKind =
  | 'LANGUAGE'
  | 'FRAMEWORK'
  | 'LIBRARY'
  | 'TOOL'
  | 'PLATFORM'
  | 'CONCEPT'
  | 'DATABASE'
  | 'METHODOLOGY'
  | 'SOFT_SKILL'
  | 'DOMAIN';

export type SkillNodeStatus = 'ACTIVE' | 'PENDING_REVIEW' | 'INACTIVE';

export interface SkillNode {
  _id: string;
  code: string;
  name: { en: string; vi: string };
  kind: SkillNodeKind;
  aliases: string[];
  parentId: string | null;
  relatedIds: string[];
  technologyId: string | null;
  roleIds: string[];
  status: SkillNodeStatus;
  proposedCount: number;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SkillNodePagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface GetSkillNodesParams {
  page?: number;
  limit?: number;
  status?: SkillNodeStatus;
  kind?: SkillNodeKind;
  search?: string;
}

export interface UpdateSkillNodeDto {
  name?: { en: string; vi: string };
  kind?: SkillNodeKind;
  aliases?: string[];
}

export const SKILL_NODE_KINDS: SkillNodeKind[] = [
  'LANGUAGE',
  'FRAMEWORK',
  'LIBRARY',
  'TOOL',
  'PLATFORM',
  'CONCEPT',
  'DATABASE',
  'METHODOLOGY',
  'SOFT_SKILL',
  'DOMAIN',
];
