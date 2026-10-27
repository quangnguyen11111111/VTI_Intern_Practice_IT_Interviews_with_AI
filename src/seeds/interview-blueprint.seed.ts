import Role from '../models/role.model';
import Level from '../models/level.model';
import InterviewBlueprint, { IDifficultyMatrix, ITypeQuota } from '../models/InterviewBlueprint';

// P2-17: default blueprint per role/level pair. Every blueprint reserves one
// DISCOVERY slot so the interview can open with a rapport-building question
// (P4) before moving into the difficulty-matrix-driven technical questions.
const QUESTION_COUNT = 8;

const LEVEL_PROFILE: Record<
  'JUNIOR' | 'MIDDLE' | 'SENIOR',
  { difficultyMatrix: IDifficultyMatrix; typeQuota: ITypeQuota }
> = {
  JUNIOR: {
    difficultyMatrix: { 1: 3, 2: 3, 3: 1, 4: 0, 5: 0 },
    typeQuota: { DISCOVERY: 1, THEORY: 4, PRACTICAL: 2, DEBUG: 1 },
  },
  MIDDLE: {
    difficultyMatrix: { 1: 0, 2: 2, 3: 3, 4: 2, 5: 0 },
    typeQuota: { DISCOVERY: 1, THEORY: 2, PRACTICAL: 3, SCENARIO: 1, DEBUG: 1 },
  },
  SENIOR: {
    difficultyMatrix: { 1: 0, 2: 0, 3: 2, 4: 3, 5: 2 },
    typeQuota: { DISCOVERY: 1, PRACTICAL: 2, SCENARIO: 2, SYSTEM_DESIGN: 2 },
  },
};

const ROLE_CODES = ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'DEVOPS_ENGINEER'];
const LEVEL_CODES: Array<'JUNIOR' | 'MIDDLE' | 'SENIOR'> = ['JUNIOR', 'MIDDLE', 'SENIOR'];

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
