// Tác dụng: Blueprint mặc định cho mỗi cặp role/level, có slot DISCOVERY.
import Role from '../models/role.model';
import Level from '../models/level.model';
import InterviewBlueprint, { IDifficultyMatrix, ITypeQuota } from '../models/interview-blueprint.model';

// P2-17: default blueprint per role/level pair. Every blueprint reserves one
// DISCOVERY slot so the interview can open with a rapport-building question
// (P4) before moving into the difficulty-matrix-driven technical questions.
//
// Role/level scope is pinned to the instructor-approved decision in
// `docs/pham-vi-du-an.md` ("ĐÃ DUYỆT 13/10/2026"): question bank + blueprint
// coverage is limited to Frontend / Backend / Tester × Fresher / Junior / Senior.
// Do not add roles/levels here without updating that approval record first.
const QUESTION_COUNT = 8;

const LEVEL_PROFILE: Record<
  'FRESHER' | 'JUNIOR' | 'SENIOR',
  { difficultyMatrix: IDifficultyMatrix; typeQuota: ITypeQuota }
> = {
  FRESHER: {
    difficultyMatrix: { 1: 4, 2: 3, 3: 1, 4: 0, 5: 0 },
    typeQuota: { DISCOVERY: 1, THEORY: 5, PRACTICAL: 2 },
  },
  JUNIOR: {
    difficultyMatrix: { 1: 1, 2: 3, 3: 3, 4: 1, 5: 0 },
    typeQuota: { DISCOVERY: 1, THEORY: 3, PRACTICAL: 3, DEBUG: 1 },
  },
  SENIOR: {
    difficultyMatrix: { 1: 0, 2: 0, 3: 2, 4: 4, 5: 2 },
    typeQuota: { DISCOVERY: 1, PRACTICAL: 2, SCENARIO: 2, SYSTEM_DESIGN: 2, DEBUG: 1 },
  },
};

const ROLE_CODES = ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'QA_ENGINEER'];
const LEVEL_CODES: Array<'FRESHER' | 'JUNIOR' | 'SENIOR'> = ['FRESHER', 'JUNIOR', 'SENIOR'];

export const seedInterviewBlueprints = async () => {
  console.log('🔄 Đang seed dữ liệu InterviewBlueprint...');

  const [roles, levels] = await Promise.all([
    Role.find({ code: { $in: ROLE_CODES } }),
    Level.find({ code: { $in: LEVEL_CODES } }),
  ]);
  const roleByCode = new Map(roles.map((r) => [r.code, r]));
  const levelByCode = new Map(levels.map((l) => [l.code, l]));

  let created = 0;
  for (const roleCode of ROLE_CODES) {
    const role = roleByCode.get(roleCode);
    if (!role) continue;

    for (const levelCode of LEVEL_CODES) {
      const level = levelByCode.get(levelCode);
      if (!level) continue;

      const existing = await InterviewBlueprint.findOne({ roleId: role._id, levelId: level._id, status: 'PUBLISHED' });
      if (existing) continue;

      const profile = LEVEL_PROFILE[levelCode];
      await InterviewBlueprint.create({
        name: `${role.name} - ${level.name} Blueprint`,
        roleId: role._id,
        levelId: level._id,
        status: 'PUBLISHED',
        questionCount: QUESTION_COUNT,
        difficultyMatrix: profile.difficultyMatrix,
        typeQuota: profile.typeQuota,
        minTechCoverage: 0.6,
        recencyCooldownSessions: 3,
        probeBudget: 2,
        questionMix: { verifyClaimed: 0.5, probeGap: 0.3, cvGrounded: 0.2 },
        createdBy: null,
      });
      created += 1;
    }
  }

  console.log(`✅ Đã seed ${created} InterviewBlueprint (PUBLISHED)`);
};
