// Tác dụng: Ghép thông tin JD/CV thành đoạn văn bản ngắn (briefing) làm ngữ cảnh cho AI sinh / cá nhân
//   hoá câu hỏi. Không chứa dữ liệu cá nhân của ứng viên.
import type { CvInterviewInsights, JdInterviewInsights } from '../ai/extraction-prompt';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { NECESSITY_RANK } from './selection-helpers';
import type { NewCvClaim } from './edited-cv';

const BRIEFING_MAX_CHARS = 6000;

// Ghep interviewInsights cua JD + CV thanh van ban ngan gon cho prompt sinh cau hoi (tang AI draft).
export function buildInterviewBriefing(cv: CvInterviewInsights | null, jd: JdInterviewInsights | null): string | null {
  const lines: string[] = [];
  const list = (label: string, items: string[] | undefined) => {
    if (items && items.length > 0) lines.push(`${label}: ${items.join('; ')}`);
  };
  if (jd) {
    lines.push('# Vị trí tuyển dụng (JD)');
    if (jd.jobTitle) lines.push(`Chức danh: ${jd.jobTitle}${jd.seniority ? ` (${jd.seniority})` : ''}`);
    if (jd.summary) lines.push(`Tóm tắt: ${jd.summary}`);
    list('Bắt buộc', jd.mustHaveSkills);
    list('Ưu tiên', jd.niceToHaveSkills);
    list('Kiến thức nghiệp vụ', jd.domainKnowledge);
    list('Chủ đề cần đánh giá', jd.interviewFocusAreas.map((f) => `${f.topic} [${f.priority}]`));
  }
  if (cv) {
    lines.push('# Ứng viên (CV)');
    if (cv.currentTitle) lines.push(`Vị trí hiện tại: ${cv.currentTitle}${cv.seniority ? ` (${cv.seniority})` : ''}`);
    if (cv.summary) lines.push(`Tóm tắt: ${cv.summary}`);
    for (const h of cv.projectHighlights) {
      const parts = [h.name, h.technologies.length ? `công nghệ: ${h.technologies.join(', ')}` : '', h.challenges ? `thách thức: ${h.challenges}` : '']
        .filter(Boolean);
      lines.push(`Dự án: ${parts.join(' | ')}`);
    }
    list('Điểm cần xác minh', cv.gapsToVerify);
    list('Chủ đề nên đào sâu', cv.interviewFocusAreas.map((f) => `${f.topic} [${f.priority}]`));
  }
  if (lines.length === 0) return null;
  return lines.join('\n').slice(0, BRIEFING_MAX_CHARS);
}

// Ngu canh cho AI ca nhan hoa: ban tom tat insights + yeu cau/trach nhiem JD + du an CV (khong du lieu ca nhan).
export function buildPersonalizeBriefing(
  insightsBriefing: string | null,
  jd: Pick<IJobRequirementProfile, 'requirements' | 'responsibilities'> | null,
  cv: Pick<ICandidateProfile, 'projects'> | null,
  newClaims: Pick<NewCvClaim, 'title' | 'text'>[] = []
): string | null {
  const lines: string[] = [];
  if (insightsBriefing) lines.push(insightsBriefing);
  // MATCH-4: câu ứng viên viết thêm trong "CV theo JD"; đặt trước phần JD dài để không bị cắt ở mốc 8000 ký tự.
  if (newClaims.length) {
    lines.push('# Câu ứng viên vừa viết thêm trong CV cho vị trí này', ...newClaims.slice(0, 6).map((c) => `- ${c.title ? `${c.title}: ` : ''}${c.text}`));
  }
  const requirements = [...(jd?.requirements ?? [])]
    .sort((a, b) => NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity])
    .slice(0, 12)
    .map((r) => `- [${r.necessity}] ${r.rawLabel}`);
  if (requirements.length) lines.push('# Yêu cầu JD', ...requirements);
  const responsibilities = (jd?.responsibilities ?? []).slice(0, 8).map((r) => `- ${r}`);
  if (responsibilities.length) lines.push('# Trách nhiệm công việc', ...responsibilities);
  if (!insightsBriefing) {
    const projects = (cv?.projects ?? []).slice(0, 5).map((p) => `- ${p.title}${p.summary ? `: ${p.summary}` : ''}`);
    if (projects.length) lines.push('# Dự án trong CV', ...projects);
  }
  if (lines.length === 0) return null;
  return lines.join('\n').slice(0, 8000);
}
