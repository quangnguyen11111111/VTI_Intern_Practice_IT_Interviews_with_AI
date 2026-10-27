import { injectable } from 'tsyringe';
import { PromptTemplate } from '../../utils/PromptTemplate';
import { SelectedQuestion } from './types';

export interface CvGroundedSourceItem {
  // Vi tri duy nhat trong danh sach ghep (projects + experiences) — dung de loai trừ khi replan,
  // tranh dung chung mot source hai lan. KHONG dung cho provenance.cvProjectIndex.
  id: number;
  // Vi tri goc trong cv.projects (chi co y nghia voi kind PROJECT) — dung cho provenance.cvProjectIndex.
  originalIndex: number;
  kind: 'PROJECT' | 'EXPERIENCE';
  title: string;
  skillIds: string[];
}

export interface CvGroundedCvInput {
  projects: { title: string; summary: string; skillIds: string[] }[];
  experiences: { title: string; company: string; skillIds: string[] }[];
}

export interface SkillLabel {
  en: string;
  vi: string;
}

const PROJECT_TEMPLATES: { en: string; vi: string }[] = [
  {
    en: "Walk me through the '{{title}}' project. What was your specific role and how did you use {{skill}}?",
    vi: 'Hãy kể chi tiết về dự án "{{title}}". Vai trò cụ thể của bạn là gì và bạn đã dùng {{skill}} như thế nào?',
  },
  {
    en: "In the project '{{title}}', what was the hardest technical problem involving {{skill}}, and how did you solve it?",
    vi: 'Trong dự án "{{title}}", vấn đề kỹ thuật khó nhất liên quan đến {{skill}} là gì và bạn đã giải quyết ra sao?',
  },
  {
    en: "Looking back at '{{title}}', if you had to redo the {{skill}} part, what would you change and why?",
    vi: 'Nhìn lại dự án "{{title}}", nếu làm lại phần {{skill}}, bạn sẽ thay đổi điều gì và vì sao?',
  },
];

const EXPERIENCE_TEMPLATES: { en: string; vi: string }[] = [
  {
    en: 'At {{title}}, you worked with {{skill}}. Describe a concrete task where you applied it.',
    vi: 'Khi làm việc tại {{title}}, bạn có dùng {{skill}}. Hãy mô tả một công việc cụ thể bạn đã áp dụng nó.',
  },
  {
    en: 'During your time at {{title}}, what trade-offs did you face when using {{skill}}?',
    vi: 'Trong thời gian làm tại {{title}}, bạn đã gặp đánh đổi (trade-off) gì khi dùng {{skill}}?',
  },
];

const GENERIC_SKILL_LABEL: SkillLabel = { en: 'this technology', vi: 'công nghệ này' };

// P2-7: sinh cau hoi truc tiep tu CV.projects/experiences, 0 token — dung lam tang 2 cua fallback B6
// va lam nguon CV_GROUNDED cho questionMix khi ngan hang cau hoi khong du.
@injectable()
export class CvGroundedQuestionBuilder {
  listSources(cv: CvGroundedCvInput): CvGroundedSourceItem[] {
    const projectSources: CvGroundedSourceItem[] = cv.projects
      .map((project, originalIndex) => ({ id: 0, originalIndex, kind: 'PROJECT' as const, title: project.title, skillIds: project.skillIds }))
      .filter((item) => item.skillIds.length > 0 && item.title.trim().length > 0);
    const experienceSources: CvGroundedSourceItem[] = cv.experiences
      .map((experience, originalIndex) => ({ id: 0, originalIndex, kind: 'EXPERIENCE' as const, title: experience.title, skillIds: experience.skillIds }))
      .filter((item) => item.skillIds.length > 0 && item.title.trim().length > 0);
    return [...projectSources, ...experienceSources].map((item, id) => ({ ...item, id }));
  }

  build(
    sources: CvGroundedSourceItem[],
    count: number,
    targetDifficulty: number,
    skillNameById: Map<string, SkillLabel>,
    startOrder: number,
    excludeIds: Set<number> = new Set()
  ): SelectedQuestion[] {
    const usable = sources.filter((source) => !excludeIds.has(source.id));
    const picked = usable.slice(0, Math.max(0, count));

    return picked.map((source, position) => {
      const templates = source.kind === 'PROJECT' ? PROJECT_TEMPLATES : EXPERIENCE_TEMPLATES;
      const template = templates[position % templates.length];
      const primarySkillId = source.skillIds[0] ?? null;
      const skillLabel = (primarySkillId && skillNameById.get(primarySkillId)) || GENERIC_SKILL_LABEL;

      const content = {
        en: PromptTemplate.injectVariables(template.en, { title: source.title, skill: skillLabel.en }),
        vi: PromptTemplate.injectVariables(template.vi, { title: source.title, skill: skillLabel.vi }),
      };

      return {
        bankItemId: null,
        order: startOrder + position,
        content,
        difficulty: clampDifficulty(targetDifficulty),
        type: 'PROJECT',
        skillIds: source.skillIds,
        expectedKeyPoints: source.skillIds.map((skillId, index) => ({
          id: `cv-kp-${source.kind.toLowerCase()}-${source.id}-${index}`,
          label: {
            en: `Mentions a concrete detail about ${(skillNameById.get(skillId) || GENERIC_SKILL_LABEL).en}`,
            vi: `Đề cập chi tiết cụ thể về ${(skillNameById.get(skillId) || GENERIC_SKILL_LABEL).vi}`,
          },
          weight: 1 / source.skillIds.length,
          required: false,
          aliases: [],
          skillId,
        })),
        provenance: {
          source: 'CV_GROUNDED',
          cvProjectIndex: source.kind === 'PROJECT' ? source.originalIndex : undefined,
        },
      };
    });
  }
}

function clampDifficulty(value: number): number {
  return Math.max(1, Math.min(5, Math.round(value)));
}
