import { injectable } from 'tsyringe';
import { PromptTemplate } from '../../utils/PromptTemplate';
import { SelectedQuestion } from './types';

export interface CvGroundedSourceItem {
  // Vi tri duy nhat trong danh sach ghep (projects + experiences) — dung de loai trừ khi replan,
  // tranh dung chung mot source hai lan. KHONG dung cho provenance.cvProjectIndex.
  id: number;
  // Vi tri goc trong cv.projects (chi co y nghia voi kind PROJECT) — dung cho provenance.cvProjectIndex.
  originalIndex: number;
  kind: 'PROJECT' | 'EXPERIENCE' | 'HIGHLIGHT' | 'FOCUS' | 'GAP';
  title: string;
  skillIds: string[];
  // Chi dung cho nguon tu interviewInsights (AI trich xuat): ten cong nghe dang chuoi va chi tiet (thach thuc).
  skillLabel?: string;
  detail?: string;
  origin?: 'CV' | 'JD';
}

// Ban tom tat cho nguoi phong van do AI trich xuat tu CV/JD (xem extraction-prompt.ts).
export interface CvGroundedInsightInput {
  projectHighlights: { name: string; technologies: string[]; challenges: string | null }[];
  focusAreas: { topic: string; priority: 'HIGH' | 'MEDIUM' | 'LOW'; origin: 'CV' | 'JD' }[];
  gapsToVerify: string[];
}

export interface CvGroundedCvInput {
  projects: { title: string; summary: string; skillIds: string[] }[];
  experiences: { title: string; company: string; skillIds: string[] }[];
  insights?: CvGroundedInsightInput | null;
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

const HIGHLIGHT_CHALLENGE_TEMPLATE = {
  en: "In the project '{{title}}' your CV mentions this challenge: \"{{detail}}\". How did you analyse and solve it, and how did you use {{skill}}?",
  vi: 'Trong dự án "{{title}}", CV của bạn có nêu thách thức: "{{detail}}". Bạn đã phân tích và giải quyết vấn đề này như thế nào, {{skill}} được dùng ra sao?',
};

const HIGHLIGHT_TEMPLATE = {
  en: "Describe the architecture of the '{{title}}' project and the part you built yourself with {{skill}}.",
  vi: 'Hãy mô tả kiến trúc của dự án "{{title}}" và phần bạn trực tiếp xây dựng bằng {{skill}}.',
};

const FOCUS_TEMPLATES: Record<'CV' | 'JD', { en: string; vi: string }> = {
  JD: {
    en: 'This role requires "{{title}}". Share a concrete situation where you handled it and what the result was.',
    vi: 'Vị trí này yêu cầu "{{title}}". Hãy chia sẻ một tình huống thực tế bạn đã xử lý liên quan đến chủ đề này và kết quả đạt được.',
  },
  CV: {
    en: 'Your CV suggests experience with "{{title}}". Go deeper: what decisions did you make and why?',
    vi: 'CV của bạn cho thấy kinh nghiệm về "{{title}}". Hãy đi sâu hơn: bạn đã đưa ra những quyết định kỹ thuật nào và vì sao?',
  },
};

const GAP_TEMPLATE = {
  en: 'One point in your CV needs clarification: "{{title}}". Can you explain it with concrete details?',
  vi: 'Một điểm trong CV cần được làm rõ: "{{title}}". Bạn có thể giải thích cụ thể hơn không?',
};

const INSIGHT_KEY_POINT = {
  en: 'Gives a concrete example with own role, decisions and measurable result',
  vi: 'Đưa ra ví dụ cụ thể: vai trò của bản thân, quyết định kỹ thuật và kết quả đo được',
};

const PRIORITY_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;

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
    return [...this.listInsightSources(cv.insights ?? null), ...projectSources, ...experienceSources].map((item, id) => ({ ...item, id }));
  }

  // Nguon giau ngu canh nhat dung truoc: du an noi bat (co thach thuc), chu de trong tam theo uu tien, diem can xac minh.
  private listInsightSources(insights: CvGroundedInsightInput | null): CvGroundedSourceItem[] {
    if (!insights) return [];
    const highlights: CvGroundedSourceItem[] = insights.projectHighlights
      .filter((h) => h.name.trim().length > 0)
      .map((h) => ({
        id: 0,
        originalIndex: -1,
        kind: 'HIGHLIGHT' as const,
        title: h.name,
        skillIds: [],
        skillLabel: h.technologies[0],
        detail: h.challenges ?? undefined,
      }));
    const focus: CvGroundedSourceItem[] = [...insights.focusAreas]
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
      .filter((f) => f.topic.trim().length > 0)
      .map((f) => ({ id: 0, originalIndex: -1, kind: 'FOCUS' as const, title: f.topic, skillIds: [], origin: f.origin }));
    const gaps: CvGroundedSourceItem[] = insights.gapsToVerify
      .filter((g) => g.trim().length > 0)
      .map((g) => ({ id: 0, originalIndex: -1, kind: 'GAP' as const, title: g, skillIds: [] }));
    // Xen ke de mot phien khong chi toan cau hoi du an.
    const merged: CvGroundedSourceItem[] = [];
    const max = Math.max(highlights.length, focus.length, gaps.length);
    for (let i = 0; i < max; i += 1) {
      if (highlights[i]) merged.push(highlights[i]);
      if (focus[i]) merged.push(focus[i]);
      if (gaps[i]) merged.push(gaps[i]);
    }
    return merged;
  }

  private buildInsightQuestion(source: CvGroundedSourceItem, order: number, targetDifficulty: number): SelectedQuestion {
    const skill = source.skillLabel ? { en: source.skillLabel, vi: source.skillLabel } : GENERIC_SKILL_LABEL;
    let template: { en: string; vi: string };
    let type: SelectedQuestion['type'];
    if (source.kind === 'HIGHLIGHT') {
      template = source.detail ? HIGHLIGHT_CHALLENGE_TEMPLATE : HIGHLIGHT_TEMPLATE;
      type = 'PROJECT';
    } else if (source.kind === 'FOCUS') {
      template = FOCUS_TEMPLATES[source.origin ?? 'JD'];
      type = 'SCENARIO';
    } else {
      template = GAP_TEMPLATE;
      type = 'DISCOVERY';
    }
    const vars = { title: source.title, skill: '', detail: source.detail ?? '' };
    return {
      bankItemId: null,
      order,
      content: {
        en: PromptTemplate.injectVariables(template.en, { ...vars, skill: skill.en }),
        vi: PromptTemplate.injectVariables(template.vi, { ...vars, skill: skill.vi }),
      },
      difficulty: clampDifficulty(targetDifficulty),
      type,
      skillIds: [],
      expectedKeyPoints: [
        {
          id: `cv-kp-${source.kind.toLowerCase()}-${source.id}-0`,
          label: INSIGHT_KEY_POINT,
          weight: 1,
          required: false,
          aliases: [],
          skillId: null,
        },
      ],
      provenance: { source: source.kind === 'FOCUS' && source.origin === 'JD' ? 'PROBE_GAP' : 'CV_GROUNDED' },
    };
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
      if (source.kind === 'HIGHLIGHT' || source.kind === 'FOCUS' || source.kind === 'GAP') {
        return this.buildInsightQuestion(source, startOrder + position, targetDifficulty);
      }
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
