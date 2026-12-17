// Tác dụng: Dựng "CV dùng để phỏng vấn" từ hồ sơ CV gốc + bản "CV theo JD" người dùng đã sửa (MATCH-4), 0 token.
//   So bản đã lưu với bản nháp đầu (buildInitialDraft) rồi chỉ áp phần KHÁC nhau: chưa sửa gì thì CV y như gốc.
//
// ĐỌC THEO LUỒNG: "Sinh câu hỏi cho phiên" (docs/huong-dan-doc-code-theo-luong.md mục 3.7)
//   ← SelectionDataLoader.loadClassificationContext (chọn câu), InterviewSetupSuggestionService.suggest (nhãn "CV chưa có")
//   → buildInitialDraft (TailoredCvService), SkillNormalizer.findAllExact
import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { ICandidateExperience, ICandidateProfile, ICandidateProject } from '../../models/candidate-profile.model';
import { IFitAssessment, ITailoredCvEntry } from '../../models/fit-assessment.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import type { CvInterviewInsights } from '../ai/extraction-prompt';
import { SkillNormalizer } from '../taxonomy/SkillNormalizer';
import { containsTerm } from '../fit/RequirementEvidenceMatcher';
import { buildInitialDraft, confirmedDraft, hasUnfilledPlaceholder, sanitizeDraft, TAILORED_CV_LIMITS, TailoredCvDraft } from '../fit/TailoredCvService';

/** Phần của hồ sơ CV mà việc chọn câu hỏi đọc tới. */
export type InterviewCv = Pick<ICandidateProfile, 'skills' | 'projects' | 'experiences' | 'interviewInsights'>;

/** Một câu người dùng viết mới / viết lại trong CV theo JD: người phỏng vấn nên hỏi để kiểm chứng. */
export interface NewCvClaim {
  kind: 'EXPERIENCE' | 'PROJECT';
  /** Vị trí trong danh sách kinh nghiệm / dự án của CV đã sửa. */
  index: number;
  title: string;
  text: string;
  skillIds: string[];
}

export interface EditedCv {
  cv: InterviewCv;
  /** cv.projects[i] là dự án thứ mấy trong hồ sơ gốc (null = dự án người dùng thêm). */
  projectOrigins: (number | null)[];
  newClaims: NewCvClaim[];
  /** Kỹ năng CV gốc không có, người dùng vừa ghi thêm. */
  addedSkillIds: string[];
}

/** Tra mọi kỹ năng được nêu trong các đoạn chữ. */
export type SkillFinder = (texts: string[]) => Promise<Set<string>>;

const norm = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const toObjectIds = (ids: string[]) => ids.map((id) => new mongoose.Types.ObjectId(id));

// Câu còn ô [...] chưa điền chưa phải lời khẳng định của ứng viên: không hỏi, không tính kỹ năng.
const writtenBullets = (entry: ITailoredCvEntry): string[] => entry.bullets.filter((b) => b.trim() && !hasUnfilledPlaceholder(b));
const entryTexts = (entry: ITailoredCvEntry): string[] => [entry.title, ...entry.technologies, ...writtenBullets(entry)];
const draftTexts = (draft: TailoredCvDraft): string[] =>
  [
    draft.headline,
    draft.summary,
    ...draft.skills,
    ...draft.achievements,
    ...draft.certifications,
    ...[...draft.experiences, ...draft.projects].flatMap(entryTexts),
  ].filter((text) => !hasUnfilledPlaceholder(text));

// Mục trong bản đã sửa ứng với mục nào của bản nháp đầu: cùng tên trước (ưu tiên cùng vị trí), rồi tới còn chung một
// gạch đầu dòng (người dùng đổi tên mục). Mỗi mục gốc chỉ dùng một lần.
function matchEntries(edited: ITailoredCvEntry[], initial: ITailoredCvEntry[]): (number | null)[] {
  const used = new Set<number>();
  const result: (number | null)[] = edited.map(() => null);
  const assign = (matches: (entry: ITailoredCvEntry, candidate: ITailoredCvEntry) => boolean) => {
    edited.forEach((entry, i) => {
      if (result[i] !== null) return;
      const order = [i, ...initial.map((_, j) => j)].filter((j) => j < initial.length && !used.has(j));
      const hit = order.find((j) => matches(entry, initial[j]));
      if (hit === undefined) return;
      used.add(hit);
      result[i] = hit;
    });
  };
  assign((a, b) => norm(a.title) !== '' && norm(a.title) === norm(b.title) && norm(a.subtitle) === norm(b.subtitle));
  assign((a, b) => norm(a.title) !== '' && norm(a.title) === norm(b.title));
  assign((a, b) => a.bullets.some((x) => norm(x) !== '' && b.bullets.some((y) => norm(x) === norm(y))));
  return result;
}

/** Hàm thuần (trừ `findSkills`): hồ sơ gốc + bản đã sửa → CV dùng để phỏng vấn; null khi không có gì khác. */
export async function applyEditedCv(
  original: InterviewCv,
  initial: TailoredCvDraft,
  edited: TailoredCvDraft,
  findSkills: SkillFinder
): Promise<EditedCv | null> {
  if (same(initial, edited)) return null;

  // --- Kỹ năng: giữ của CV gốc, bớt cái người dùng đã xoá hẳn khỏi CV, thêm cái mới ghi.
  const [before, after] = await Promise.all([findSkills(draftTexts(initial)), findSkills(draftTexts(edited))]);
  const originalIds = new Set(original.skills.map((s) => s.skillId.toString()));
  const removed = new Set([...before].filter((id) => !after.has(id)));
  const addedSkillIds = [...after].filter((id) => !before.has(id) && !originalIds.has(id));
  const skills: InterviewCv['skills'] = [
    ...original.skills.filter((s) => !removed.has(s.skillId.toString())),
    ...toObjectIds(addedSkillIds).map((skillId) => ({
      skillId,
      evidence: 'EXPLICIT' as const,
      source: 'SKILL_SECTION' as const,
      yearsUsed: null,
      lastUsedYear: null,
      strength: 0,
      mentions: 1,
    })),
  ];

  // Kỹ năng của một mục: thứ tự cũ trước (câu mẫu lấy kỹ năng đầu tiên), cái bị bỏ thì thôi, cái mới nối sau.
  const entrySkillIds = async (entry: ITailoredCvEntry, originalEntryIds: string[]): Promise<string[]> => {
    const kept = originalEntryIds.filter((id) => !removed.has(id));
    return [...new Set([...kept, ...(await findSkills(entryTexts(entry)))])];
  };

  // --- Kinh nghiệm và dự án: theo đúng danh sách trong bản đã sửa (mục bị xoá thì không hỏi nữa).
  const experienceOrigins = matchEntries(edited.experiences, initial.experiences);
  const experiences = await Promise.all(
    edited.experiences.map(async (entry, i): Promise<ICandidateExperience> => {
      const origin = experienceOrigins[i];
      const source = origin === null ? null : original.experiences[origin];
      if (source && same(entry, initial.experiences[origin!])) return source;
      return {
        title: entry.title,
        company: entry.subtitle,
        fromYear: source?.fromYear ?? null,
        toYear: source?.toYear ?? null,
        skillIds: toObjectIds(await entrySkillIds(entry, (source?.skillIds ?? []).map(String))),
        hasQuantifiedImpact: source?.hasQuantifiedImpact ?? false,
        bullets: writtenBullets(entry),
      };
    })
  );

  const projectOrigins = matchEntries(edited.projects, initial.projects);
  const projects = await Promise.all(
    edited.projects.map(async (entry, i): Promise<ICandidateProject> => {
      const origin = projectOrigins[i];
      const source = origin === null ? null : original.projects[origin];
      if (source && same(entry, initial.projects[origin!])) return source;
      return {
        title: entry.title,
        summary: writtenBullets(entry).join(' ').slice(0, 1000),
        skillIds: toObjectIds(await entrySkillIds(entry, (source?.skillIds ?? []).map(String))),
        role: entry.subtitle || null,
      };
    })
  );

  // --- Câu mới viết: không trùng câu nào của bản nháp đầu (bỏ qua khác biệt dấu câu, hoa thường).
  const knownBullets = new Set([...initial.experiences, ...initial.projects].flatMap((e) => e.bullets.map(norm)));
  const claimsOf = (kind: NewCvClaim['kind'], entries: ITailoredCvEntry[]) =>
    entries.flatMap((entry, index) =>
      writtenBullets(entry)
        .filter((text) => !knownBullets.has(norm(text)))
        .map((text) => ({ kind, index, title: entry.title.trim(), text: text.trim() }))
    );
  const newClaims = await Promise.all(
    [...claimsOf('EXPERIENCE', edited.experiences), ...claimsOf('PROJECT', edited.projects)].map(async (claim) => ({
      ...claim,
      skillIds: [...(await findSkills([claim.text]))],
    }))
  );

  const insights = original.interviewInsights
    ? await editedInsights(original.interviewInsights, { original, initial, edited, projectOrigins, removed, findSkills })
    : null;

  return { cv: { skills, experiences, projects, interviewInsights: insights }, projectOrigins, newClaims, addedSkillIds };
}

// Bản tóm tắt CV (AI rút từ CV gốc) đi vào ngữ cảnh prompt: sửa theo CV mới để người phỏng vấn không hỏi điều đã bị xoá.
async function editedInsights(
  insights: CvInterviewInsights,
  ctx: {
    original: InterviewCv;
    initial: TailoredCvDraft;
    edited: TailoredCvDraft;
    projectOrigins: (number | null)[];
    removed: Set<string>;
    findSkills: SkillFinder;
  }
): Promise<CvInterviewInsights> {
  const { original, initial, edited, projectOrigins, removed, findSkills } = ctx;
  const keepNames = async (names: string[]): Promise<string[]> => {
    const ids = await Promise.all(names.map((name) => findSkills([name])));
    return names.filter((_, i) => ids[i].size === 0 || [...ids[i]].some((id) => !removed.has(id)));
  };

  // Cùng cách ghép dự án ↔ tóm tắt dự án với buildInitialDraft.
  const projectOf = (name: string) => original.projects.findIndex((p) => containsTerm(name, p.title) || containsTerm(p.title, name));
  const projectHighlights = insights.projectHighlights.flatMap((highlight) => {
    const origin = projectOf(highlight.name);
    if (origin < 0) return [highlight]; // không có trong trình soạn CV nên người dùng không thể đã sửa / xoá
    const editedIndex = projectOrigins.indexOf(origin);
    if (editedIndex < 0) return []; // người dùng đã xoá dự án này
    const entry = edited.projects[editedIndex];
    if (same(entry, initial.projects[origin])) return [highlight];
    const stillWritten = (text: string | null) =>
      text && entry.bullets.some((b) => norm(b) === norm(text.trim().slice(0, TAILORED_CV_LIMITS.text))) ? text : null;
    return [
      {
        ...highlight,
        name: entry.title || highlight.name,
        role: entry.subtitle || null,
        technologies: entry.technologies,
        responsibilities: stillWritten(highlight.responsibilities),
        challenges: stillWritten(highlight.challenges),
      },
    ];
  });

  const { techStack } = insights;
  const [languages, frameworks, databases, cloudDevops, tools] = await Promise.all(
    [techStack.languages, techStack.frameworks, techStack.databases, techStack.cloudDevops, techStack.tools].map(keepNames)
  );
  return {
    ...insights,
    currentTitle: edited.headline !== initial.headline ? edited.headline || null : insights.currentTitle,
    summary: edited.summary !== initial.summary && !hasUnfilledPlaceholder(edited.summary) ? edited.summary || null : insights.summary,
    techStack: { ...techStack, languages, frameworks, databases, cloudDevops, tools },
    projectHighlights,
  };
}

/**
 * CV dùng để phỏng vấn của một đối chiếu. null = không có bản đã sửa (hoặc bản đã lưu không khác bản nháp đầu), nơi gọi
 * dùng hồ sơ gốc. Lấy dữ liệu đã lưu trên FitAssessment, không gọi AI.
 */
export async function loadEditedCv(
  assessment: Pick<IFitAssessment, 'tailoredCv' | 'gapActions' | 'breakdown'>,
  cv: ICandidateProfile | null,
  jd: IJobRequirementProfile | null,
  skillNodeRepository: ISkillNodeRepository
): Promise<EditedCv | null> {
  if (!assessment.tailoredCv || !cv || !jd) return null;

  const nodes = await skillNodeRepository.findAllActive();
  const nameById = new Map(nodes.map((n) => [String(n._id), n.name.vi ?? n.name.en]));
  const idByName = new Map(nodes.flatMap((n) => [n.name.vi, n.name.en].filter(Boolean).map((name) => [norm(name), String(n._id)] as const)));
  const normalizer = new SkillNormalizer(skillNodeRepository);
  // Trình soạn CV ghi TÊN kỹ năng, tên có khi không nằm trong alias: khớp nguyên tên trước, rồi dò alias trong câu.
  const findSkills: SkillFinder = async (texts) => {
    const found = new Set<string>();
    for (const text of texts) {
      const byName = idByName.get(norm(text));
      if (byName) found.add(byName);
      for (const id of await normalizer.findAllExact(text)) found.add(id);
    }
    return found;
  };

  // Bản đã lưu đi qua sanitizeDraft (cắt độ dài, che liên hệ) nên bản nháp đầu cũng phải qua, không thì câu gốc dài bị
  // coi là câu mới. Chạy hai lần vì lần cắt đầu có thể để lại khoảng trắng cuối câu.
  const initial = sanitizeDraft(
    sanitizeDraft(
      buildInitialDraft({
        cv,
        jd,
        gapActions: assessment.gapActions ?? [],
        breakdown: assessment.breakdown ?? [],
        skillName: (id) => nameById.get(id) ?? null,
      })
    )
  );
  // Mongoose subdocument → object thường, cùng dạng với bản nháp đầu để so sánh được.
  // Câu đề xuất người dùng chưa bấm Giữ thì chưa phải lời của họ: không hỏi (MATCH-6).
  const edited = confirmedDraft(sanitizeDraft(JSON.parse(JSON.stringify(assessment.tailoredCv)) as TailoredCvDraft));
  return applyEditedCv(cv, initial, edited, findSkills);
}

/** Mã nhận ra một câu trong CV ở các buổi sau (MATCH-5); chỉ lưu mã băm, sửa dấu câu / hoa thường vẫn là câu đó. */
export const claimKey = (text: string): string => createHash('sha256').update(norm(text)).digest('hex').slice(0, 16);

/**
 * Câu nên hỏi ở ô "đào sâu CV": chỉ xét câu nói tới kỹ năng JD cần (sửa chính tả một câu khác thì vẫn hỏi như cũ).
 * Luân phiên qua các buổi (MATCH-5): câu chưa hỏi trước (ưu tiên kỹ năng CV gốc chưa có), hỏi hết thì tới câu hỏi lâu
 * nhất; không bao giờ lặp câu của buổi ngay trước (chỉ có một câu thì buổi này trả null → hỏi dự án như thường).
 * `history`: mã câu đã hỏi ở ô đào sâu CV của các buổi trước, mới nhất trước; null = buổi đó hỏi dự án.
 */
export function pickClaimToVerify(
  edited: EditedCv | null,
  jdSkillIds: Set<string>,
  history: (string | null)[] = []
): NewCvClaim | null {
  if (!edited) return null;
  const added = new Set(edited.addedSkillIds);
  const isAdded = (c: NewCvClaim) => c.skillIds.some((id) => jdSkillIds.has(id) && added.has(id));
  const ranked = edited.newClaims
    .filter((c) => c.skillIds.some((id) => jdSkillIds.has(id)))
    .map((claim) => {
      const index = history.indexOf(claimKey(claim.text));
      return { claim, sessionsAgo: index < 0 ? Infinity : index };
    })
    .filter((c) => c.sessionsAgo > 0)
    .sort((a, b) =>
      a.sessionsAgo === b.sessionsAgo ? Number(isAdded(b.claim)) - Number(isAdded(a.claim)) : b.sessionsAgo - a.sessionsAgo
    );
  return ranked[0]?.claim ?? null;
}
