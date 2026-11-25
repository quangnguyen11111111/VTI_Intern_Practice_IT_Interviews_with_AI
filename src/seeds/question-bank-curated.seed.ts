// Tác dụng: Ghi 45 câu hỏi biên soạn + câu mở đầu (question-bank-curated.data.ts) vào QuestionBankItem với
//   trạng thái PUBLISHED; upsert theo `code` nên chạy lại không tạo trùng, sửa nội dung thì tăng `version`.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: seeds/index.ts (npm run db:seed, DB trống) và scripts/apply-curated-question-bank.ts
 *   (npm run db:apply-curated-bank, áp vào DB đang có, không xoá dữ liệu).
 * → Đọc dữ liệu từ question-bank-curated.data.ts; ánh xạ mã role/level/technology/skill sang _id trong DB.
 * C2 (25/11/2026): thay ngân hàng sinh bằng template (question-bank.seed.ts, nay để DRAFT) bằng câu biên soạn.
 */
import Role from '../models/role.model';
import Level from '../models/level.model';
import Technology from '../models/technology.model';
import SkillNode from '../models/skill-node.model';
import QuestionBankItem from '../models/question-bank-item.model';
import { CURATED_QUESTIONS, CuratedQuestion, DISCOVERY_QUESTIONS } from './question-bank-curated.data';

const DISCOVERY_KEY_POINTS = [
  { en: 'Answers with a specific, concrete situation (not a generic statement)', vi: 'Trả lời bằng tình huống cụ thể, rõ ràng (không nói chung chung)', weight: 0.4,
    aliases: ['du an', 'project', 'cong ty', 'khach hang', 'nam 20', 'cu the'] },
  { en: 'States their own role and decisions separately from the team\'s', vi: 'Nói rõ vai trò và quyết định của bản thân, tách khỏi phần của cả team', weight: 0.3,
    aliases: ['toi da', 'toi chiu trach nhiem', 'phan cua toi', 'i was responsible', 'my role', 'i decided'] },
  { en: 'Reflects on the outcome or lesson learned', vi: 'Có nhìn lại kết quả hoặc bài học rút ra', weight: 0.3,
    aliases: ['bai hoc', 'lesson', 'ket qua', 'outcome', 'neu lam lai', 'rut kinh nghiem'] },
];

export const curatedEstimatedSeconds = (difficulty: number) => 90 + difficulty * 45;

export interface CuratedSeedResult {
  inserted: number;
  updated: number;
  unchanged: number;
  skipped: string[];
}

export async function seedCuratedQuestionBank(): Promise<CuratedSeedResult> {
  const [roles, levels, technologies, skillNodes] = await Promise.all([
    Role.find({}).select('code').lean(),
    Level.find({}).select('code').lean(),
    Technology.find({}).select('code').lean(),
    SkillNode.find({}).select('code').lean(),
  ]);
  const roleId = new Map(roles.map((r) => [r.code, r._id]));
  const levelId = new Map(levels.map((l) => [l.code, l._id]));
  const techId = new Map(technologies.map((t) => [t.code, t._id]));
  const skillId = new Map(skillNodes.map((s) => [s.code, s._id]));

  const docs: Record<string, any>[] = [];
  const skipped: string[] = [];

  const toDoc = (q: CuratedQuestion) => {
    const role = roleId.get(q.role);
    const level = levelId.get(q.level);
    if (!role || !level) {
      skipped.push(`${q.code}: thiếu role/level trong DB`);
      return null;
    }
    const skills = q.skills.map((code) => skillId.get(code)).filter(Boolean);
    const technology = q.tech ? techId.get(q.tech) : undefined;
    return {
      code: q.code,
      content: { en: q.en, vi: q.vi },
      roleIds: [role],
      levelIds: [level],
      technologyIds: technology ? [technology] : [],
      skillIds: skills,
      difficulty: q.difficulty,
      type: q.type,
      estimatedSeconds: curatedEstimatedSeconds(q.difficulty),
      expectedKeyPoints: q.keyPoints.map((kp, index) => ({
        id: `KP-${index + 1}`,
        label: { en: kp.en, vi: kp.vi },
        weight: kp.weight,
        required: index === 0,
        aliases: kp.aliases,
        skillId: skills[0] ?? null,
      })),
      followUps: q.followUps.map((text, index) => ({ whenCoverageBelow: index === 0 ? 0.5 : 0.3, questionRef: null, text })),
      mcqOptions: [],
      modelAnswer: q.answer,
      source: 'CURATED',
      status: 'PUBLISHED',
    };
  };

  for (const q of CURATED_QUESTIONS) {
    const doc = toDoc(q);
    if (doc) docs.push(doc);
  }

  const allRoleIds = ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'QA_ENGINEER'].map((c) => roleId.get(c)).filter(Boolean);
  const allLevelIds = ['FRESHER', 'JUNIOR', 'SENIOR'].map((c) => levelId.get(c)).filter(Boolean);
  DISCOVERY_QUESTIONS.forEach((question, index) => {
    docs.push({
      code: `QC-DISCOVERY-${String(index + 1).padStart(2, '0')}`,
      content: { en: question.en, vi: question.vi },
      roleIds: allRoleIds,
      levelIds: allLevelIds,
      technologyIds: [],
      skillIds: [],
      difficulty: 1,
      type: 'DISCOVERY',
      estimatedSeconds: 90,
      expectedKeyPoints: DISCOVERY_KEY_POINTS.map((kp, i) => ({
        id: `KP-${i + 1}`, label: { en: kp.en, vi: kp.vi }, weight: kp.weight, required: i === 0, aliases: kp.aliases, skillId: null,
      })),
      followUps: [
        { whenCoverageBelow: 0.5, questionRef: null, text: { en: 'Can you be more specific about your own contribution versus the team\'s?', vi: 'Bạn có thể nói rõ hơn về phần đóng góp riêng của bạn so với cả team không?' } },
        { whenCoverageBelow: 0.3, questionRef: null, text: { en: 'What would you do differently if you faced that situation again?', vi: 'Nếu gặp lại tình huống đó, bạn sẽ làm khác đi điều gì?' } },
      ],
      mcqOptions: [],
      modelAnswer: {
        en: 'A strong answer names a real project or situation, separates the candidate\'s own role and decisions from the team\'s, and reflects on the result or what they would change.',
        vi: 'Câu trả lời tốt nêu được dự án hoặc tình huống có thật, tách rõ vai trò và quyết định của bản thân với phần của cả team, và nhìn lại kết quả hoặc điều sẽ làm khác đi.',
      },
      source: 'CURATED',
      status: 'PUBLISHED',
    });
  });

  // Upsert theo code. Noi dung doi thi tang version (cac phien cu giu ban sao cau hoi da hoi nen khong bi anh huong).
  let inserted = 0;
  let updated = 0;
  let unchanged = 0;
  for (const doc of docs) {
    const existing = await QuestionBankItem.findOne({ code: doc.code }).select('content expectedKeyPoints status version').lean();
    if (!existing) {
      await QuestionBankItem.create({ ...doc, version: 1, reviewedAt: null });
      inserted += 1;
      continue;
    }
    const same =
      JSON.stringify(existing.content) === JSON.stringify(doc.content) &&
      JSON.stringify((existing.expectedKeyPoints ?? []).map((k: any) => [k.label, k.weight, k.aliases])) ===
        JSON.stringify(doc.expectedKeyPoints.map((k: any) => [k.label, k.weight, k.aliases])) &&
      existing.status === 'PUBLISHED';
    if (same) {
      unchanged += 1;
      continue;
    }
    await QuestionBankItem.updateOne({ _id: existing._id }, { $set: doc, $inc: { version: 1 } });
    updated += 1;
  }
  return { inserted, updated, unchanged, skipped };
}
