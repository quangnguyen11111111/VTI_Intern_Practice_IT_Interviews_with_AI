// Tác dụng: Gợi ý chức danh/trình độ/công nghệ/chế độ từ FitAssessment cho bước chọn chế độ của setup; công nghệ
//   JD cần mà CV đã có xếp trước, công nghệ CV còn thiếu xếp sau và được đánh dấu (TECH-2). Người dùng đã sửa CV
//   theo JD này thì xét bản đã sửa (MATCH-4).
import { inject, injectable } from 'tsyringe';
import mongoose from 'mongoose';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import Role from '../../models/role.model';
import Level from '../../models/level.model';
import Technology from '../../models/technology.model';
import SkillNodeModel from '../../models/skill-node.model';
import { AppError } from '../../utils/AppError';
import { InterviewPracticeMode } from '../../domain/interview/types';
import { loadEditedCv } from './edited-cv';

export interface InterviewSetupSuggestion {
  roleId: string | null;
  levelId: string | null;
  technologyIds: string[];
  // TECH-2: cac cong nghe trong technologyIds ma CV chua co (JD can, CV khong ghi). Rong khi khong doc duoc CV.
  missingInCvTechnologyIds: string[];
  recommendedMode: InterviewPracticeMode;
  jobTitle: string | null;
  // MATCH-4: câu hỏi sẽ dựa trên bản "CV theo JD" người dùng đã sửa (khác bản nháp đầu), không phải CV gốc.
  usesEditedCv: boolean;
}

const MAX_TECHNOLOGIES = 10;

// Tu khoa trong chuc danh JD/CV -> ma Role (role.seed.ts). Thu tu quan trong: cum cu the truoc.
const ROLE_KEYWORDS: [RegExp, string][] = [
  [/full[\s-]?stack/i, 'FULLSTACK_DEVELOPER'],
  [/front[\s-]?end|react(?!\s*native)|angular|vue/i, 'FRONTEND_DEVELOPER'],
  [/back[\s-]?end|server[\s-]?side|\bapi\b/i, 'BACKEND_DEVELOPER'],
  [/devops|\bsre\b|site reliability|platform engineer/i, 'DEVOPS_ENGINEER'],
  [/\bqa\b|\bqc\b|tester|testing|kiểm thử|automation test/i, 'QA_ENGINEER'],
  [/data engineer|\betl\b|big data/i, 'DATA_ENGINEER'],
  [/data scien|machine learning|\bml\b|\bai\b engineer|deep learning/i, 'DATA_SCIENTIST'],
  [/mobile|\bios\b|android|flutter|react\s*native|kotlin|swift/i, 'MOBILE_DEVELOPER'],
  [/cloud architect|solution architect/i, 'CLOUD_ARCHITECT'],
  [/security|bảo mật|pentest|an toàn thông tin/i, 'SECURITY_ENGINEER'],
  [/ui\s*\/?\s*ux|designer|thiết kế giao diện/i, 'UI_UX_DESIGNER'],
  [/product (manager|owner)|\bpo\b/i, 'PRODUCT_MANAGER'],
  [/business analyst|\bba\b|phân tích nghiệp vụ/i, 'BUSINESS_ANALYST'],
  [/scrum master/i, 'SCRUM_MASTER'],
];

const SENIORITY_TO_LEVEL: Record<string, string> = {
  INTERN: 'FRESHER',
  FRESHER: 'FRESHER',
  JUNIOR: 'JUNIOR',
  MIDDLE: 'MIDDLE',
  SENIOR: 'SENIOR',
  LEAD: 'LEAD',
  MANAGER: 'MANAGER',
};

export function guessRoleCode(texts: (string | null | undefined)[]): string | null {
  for (const text of texts) {
    if (!text) continue;
    for (const [pattern, code] of ROLE_KEYWORDS) {
      if (pattern.test(text)) return code;
    }
  }
  return null;
}

function normalizeTech(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+#]/g, '');
}

// Goi y chuc danh / trinh do / cong nghe cho Buoc 4 tu JD+CV da trich xuat, de nguoi dung chi can xac nhan.
@injectable()
export class InterviewSetupSuggestionService {
  constructor(
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('ICandidateProfileRepository') private readonly candidateProfileRepository: ICandidateProfileRepository,
    @inject('ISkillNodeRepository') private readonly skillNodeRepository: ISkillNodeRepository
  ) {}

  async suggest(fitAssessmentId: string, userId: string): Promise<InterviewSetupSuggestion> {
    const assessment = await this.fitAssessmentRepository.findOwned(fitAssessmentId, userId);
    if (!assessment) {
      throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    }
    const [jd, profile] = await Promise.all([
      this.jobRequirementProfileRepository.findById(assessment.jobProfileId.toString()),
      this.candidateProfileRepository.findById(assessment.candidateProfileId.toString()),
    ]);
    // MATCH-4: người dùng đã sửa CV theo JD này thì gợi ý theo bản đã sửa, giống lúc chọn câu hỏi.
    const editedCv = await loadEditedCv(assessment, profile, jd, this.skillNodeRepository);
    const cv = editedCv?.cv ?? profile;
    const jdInsights = jd?.interviewInsights ?? null;
    const cvInsights = cv?.interviewInsights ?? null;

    const roleId = await this.resolveRoleId(
      jd?.roleId ? jd.roleId.toString() : null,
      [jdInsights?.jobTitle, jd?.label, cvInsights?.primaryDomain, cvInsights?.currentTitle]
    );
    const levelId = await this.resolveLevelId(jd?.levelId ? jd.levelId.toString() : null, jdInsights?.seniority ?? cvInsights?.seniority ?? null);

    // Ky nang JD: MUST truoc, roi NICE, PLUS.
    const necessityRank = { MUST: 0, NICE: 1, PLUS: 2 } as const;
    const orderedSkillIds = [...(jd?.requirements ?? [])]
      .sort((a, b) => necessityRank[a.necessity] - necessityRank[b.necessity] || b.weight - a.weight)
      .flatMap((r) => r.skillIds.map((id) => id.toString()));
    const techNames = jdInsights
      ? [
          ...jdInsights.techStack.languages,
          ...jdInsights.techStack.frameworks,
          ...jdInsights.techStack.databases,
          ...jdInsights.techStack.cloudDevops,
          ...jdInsights.techStack.tools,
          ...jdInsights.mustHaveSkills,
        ]
      : [];
    const cvTechNames = cvInsights
      ? [
          ...cvInsights.techStack.languages,
          ...cvInsights.techStack.frameworks,
          ...cvInsights.techStack.databases,
          ...cvInsights.techStack.cloudDevops,
          ...cvInsights.techStack.tools,
        ]
      : [];
    const { technologyIds, missingInCvTechnologyIds } = await this.resolveTechnologyIds(
      orderedSkillIds,
      techNames,
      roleId,
      cv ? { skillIds: (cv.skills ?? []).map((s) => s.skillId.toString()), techNames: cvTechNames } : null
    );

    return {
      roleId,
      levelId,
      technologyIds,
      missingInCvTechnologyIds,
      recommendedMode: assessment.recommendedMode,
      jobTitle: jdInsights?.jobTitle ?? null,
      usesEditedCv: editedCv !== null,
    };
  }

  private async resolveRoleId(jdRoleId: string | null, texts: (string | null | undefined)[]): Promise<string | null> {
    if (jdRoleId) {
      const role = await Role.findOne({ _id: jdRoleId, status: 'ACTIVE' }).select('_id').lean();
      if (role) return (role._id as mongoose.Types.ObjectId).toString();
    }
    const code = guessRoleCode(texts);
    const roles = await Role.find({ status: 'ACTIVE' }).select('_id code name').lean();
    if (code) {
      const byCode = roles.find((r) => r.code === code);
      if (byCode) return (byCode._id as mongoose.Types.ObjectId).toString();
    }
    for (const text of texts) {
      if (!text) continue;
      const lower = text.toLowerCase();
      const byName = roles.find((r) => lower.includes(r.name.toLowerCase()));
      if (byName) return (byName._id as mongoose.Types.ObjectId).toString();
    }
    return null;
  }

  private async resolveLevelId(jdLevelId: string | null, seniority: string | null): Promise<string | null> {
    if (jdLevelId) {
      const level = await Level.findOne({ _id: jdLevelId, status: 'ACTIVE' }).select('_id').lean();
      if (level) return (level._id as mongoose.Types.ObjectId).toString();
    }
    const code = seniority ? SENIORITY_TO_LEVEL[seniority] : undefined;
    if (!code) return null;
    const level = await Level.findOne({ code, status: 'ACTIVE' }).select('_id').lean();
    return level ? (level._id as mongoose.Types.ObjectId).toString() : null;
  }

  // TECH-2 (08/12/2026): cong nghe van lay tu JD nhu truoc (MUST -> NICE -> PLUS, roi ten trong tom tat JD), nhung
  // xep lai: cong nghe CV DA CO len truoc, cong nghe CV CON THIEU (vd. NestJS khi CV chi co Next.js) xuong sau va
  // tra them `missingInCvTechnologyIds` de giao dien ghi "CV chưa có". Khong them cong nghe chi co trong CV (phien
  // van mo phong vong tuyen cho JD). Khong doc duoc CV -> giu thu tu JD, khong danh dau gi.
  private async resolveTechnologyIds(
    orderedSkillIds: string[],
    techNames: string[],
    roleId: string | null,
    cv: { skillIds: string[]; techNames: string[] } | null
  ): Promise<{ technologyIds: string[]; missingInCvTechnologyIds: string[] }> {
    const techFilter: Record<string, unknown> = { status: 'ACTIVE' };
    if (roleId) techFilter.roles = roleId;
    const technologies = await Technology.find(techFilter).select('_id code name').lean();
    const allowedIds = new Set(technologies.map((t) => (t._id as mongoose.Types.ObjectId).toString()));
    const techByCode = new Map(technologies.map((t) => [t.code, (t._id as mongoose.Types.ObjectId).toString()]));
    const byNormalized = new Map<string, string>();
    for (const t of technologies) {
      const id = (t._id as mongoose.Types.ObjectId).toString();
      byNormalized.set(normalizeTech(t.name), id);
      byNormalized.set(normalizeTech(t.code), id);
    }

    // Cong nghe JD theo thu tu uu tien (chua cat MAX_TECHNOLOGIES).
    const jdTechs: string[] = [];
    const pushJd = (id: string | null | undefined) => {
      if (id && allowedIds.has(id) && !jdTechs.includes(id)) jdTechs.push(id);
    };
    const jdSkillTech = await this.techIdsBySkill(orderedSkillIds, techByCode, false);
    for (const skillId of orderedSkillIds) jdSkillTech.get(skillId)?.forEach(pushJd);
    // Bo sung theo ten cong nghe trong ban tom tat JD (truong hop ky nang chua map vao SkillNode).
    for (const name of techNames) pushJd(byNormalized.get(normalizeTech(name)));

    if (!cv) return { technologyIds: jdTechs.slice(0, MAX_TECHNOLOGIES), missingInCvTechnologyIds: [] };

    // Cong nghe CV co: ky nang CV (tinh ca cong nghe cua ky nang cha: CV co Next.js thi coi nhu co React) + ten
    // trong tom tat CV do AI rut ra.
    const cvTechs = new Set<string>();
    const cvSkillTech = await this.techIdsBySkill(cv.skillIds, techByCode, true);
    for (const ids of cvSkillTech.values()) ids.forEach((id) => cvTechs.add(id));
    for (const name of cv.techNames) {
      const id = byNormalized.get(normalizeTech(name));
      if (id) cvTechs.add(id);
    }

    const ordered = [...jdTechs.filter((id) => cvTechs.has(id)), ...jdTechs.filter((id) => !cvTechs.has(id))];
    const technologyIds = ordered.slice(0, MAX_TECHNOLOGIES);
    return { technologyIds, missingInCvTechnologyIds: technologyIds.filter((id) => !cvTechs.has(id)) };
  }

  // Ky nang -> Technology, 0 token. F-20.3 (03/12/2026): seed khong dat SkillNode.technologyId (0/270 node), nen
  // truoc day nhanh nay khong bao gio ra ket qua. Nay: technologyId (neu co) -> trung `code` voi Technology -> trung
  // `code` cua ky nang cha (REACT_HOOKS -> REACT). `includeParent` (dung cho CV): lay ca cong nghe cua chinh ky
  // nang LAN cong nghe cua ky nang cha (NEXTJS -> Next.js + React).
  private async techIdsBySkill(
    skillIds: string[],
    techByCode: Map<string, string>,
    includeParent: boolean
  ): Promise<Map<string, string[]>> {
    const result = new Map<string, string[]>();
    const validSkillIds = skillIds.filter((id) => mongoose.isValidObjectId(id));
    if (validSkillIds.length === 0) return result;
    const nodes = await SkillNodeModel.find({ _id: { $in: validSkillIds } })
      .select('_id code technologyId parentId')
      .lean();
    const parentIds = nodes.map((n) => n.parentId).filter((id): id is mongoose.Types.ObjectId => Boolean(id));
    const parents = parentIds.length
      ? await SkillNodeModel.find({ _id: { $in: parentIds } }).select('_id code').lean()
      : [];
    const parentCode = new Map(parents.map((p) => [p._id.toString(), p.code]));
    for (const n of nodes) {
      const own = n.technologyId?.toString() ?? techByCode.get(n.code);
      const parent = n.parentId ? techByCode.get(parentCode.get(n.parentId.toString()) ?? '') : undefined;
      const ids = includeParent ? [own, parent] : [own ?? parent];
      result.set(n._id.toString(), ids.filter((id): id is string => Boolean(id)));
    }
    return result;
  }
}
