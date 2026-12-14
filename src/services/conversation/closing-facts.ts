// Tác dụng: CLOSE-1: gom thông tin JD mà AI được phép dùng khi trả lời câu hỏi cuối buổi của ứng viên
//   (`loadClosingFacts`: jdSnapshot / tên vị trí, cấp độ, công nghệ / hồ sơ JD qua FitAssessment). Lỗi đọc DB → dùng phần đã có.
import mongoose from 'mongoose';
import { ClosingFacts } from '../ai/interview-closing-prompt';
import FitAssessment from '../../models/fit-assessment.model';
import JobRequirementProfile from '../../models/job-requirement-profile.model';
import Role from '../../models/role.model';
import Level from '../../models/level.model';
import Technology from '../../models/technology.model';

// Phien JD+CV: ho so JD (qua FitAssessment) + ban chup jdSnapshot; phien thu cong: TEN vi tri / cap do / cong nghe da chon
// (setupData luu id). Loi doc DB -> facts co gi dung nay (AI noi khong co thong tin).
export async function loadClosingFacts(session: any): Promise<ClosingFacts> {
  const setup = session.setupData ?? {};
  const snapshot = setup.jdSnapshot ?? null;
  const facts: ClosingFacts = {
    jobTitle: snapshot?.jobTitle ?? setup.targetJobTitle ?? null,
    seniority: snapshot?.seniority ?? null,
    requiredSkills: snapshot?.mustHaveSkills?.length ? snapshot.mustHaveSkills : [],
  };
  try {
    const isId = (value: unknown) => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
    const [role, level, techs] = await Promise.all([
      !facts.jobTitle && isId(setup.jobPosition) ? Role.findById(setup.jobPosition).select('name').lean() : null,
      !facts.seniority && isId(setup.level) ? Level.findById(setup.level).select('name').lean() : null,
      !facts.requiredSkills?.length && Array.isArray(setup.techStacks)
        ? Technology.find({ _id: { $in: setup.techStacks.filter(isId) } }).select('name').lean()
        : [],
    ]);
    if (role?.name) facts.jobTitle = role.name;
    if (level?.name) facts.seniority = level.name;
    if (techs?.length) facts.requiredSkills = techs.map((t: { name: string }) => t.name);
  } catch {
    // Thieu ten thi AI chi co it thong tin hon; khong chan luot cuoi.
  }
  if (!setup.fitAssessmentId || !mongoose.isObjectIdOrHexString(String(setup.fitAssessmentId))) return facts;
  try {
    const fit = await FitAssessment.findOne({ _id: setup.fitAssessmentId, userId: session.userId }).select('jobProfileId').lean();
    if (!fit?.jobProfileId) return facts;
    const jd = await JobRequirementProfile.findOne({ _id: fit.jobProfileId, userId: session.userId })
      .select('domain location employmentType responsibilities benefits')
      .lean();
    if (!jd) return facts;
    return {
      ...facts,
      domain: jd.domain ?? null,
      location: jd.location ?? null,
      employmentType: jd.employmentType ?? null,
      responsibilities: jd.responsibilities ?? [],
      benefits: jd.benefits ?? [],
    };
  } catch {
    return facts;
  }
}
