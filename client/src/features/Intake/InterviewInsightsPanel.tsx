import React from 'react';
import type { CvInterviewInsights, InterviewFocusArea, JdInterviewInsights, SeniorityLevel, TechStackInsight } from '../../types/intake';

const SENIORITY_LABEL: Record<SeniorityLevel, string> = {
  INTERN: 'Intern',
  FRESHER: 'Fresher',
  JUNIOR: 'Junior',
  MIDDLE: 'Middle',
  SENIOR: 'Senior',
  LEAD: 'Lead',
  MANAGER: 'Manager',
};

const WORK_MODE_LABEL = { ONSITE: 'Tại văn phòng', HYBRID: 'Hybrid', REMOTE: 'Remote' } as const;

const PRIORITY_STYLE: Record<InterviewFocusArea['priority'], string> = {
  HIGH: 'bg-rose-50 text-rose-700 border-rose-100',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-100',
  LOW: 'bg-slate-50 text-slate-600 border-slate-100',
};
const PRIORITY_LABEL: Record<InterviewFocusArea['priority'], string> = { HIGH: 'Cao', MEDIUM: 'Trung bình', LOW: 'Thấp' };

const TECH_GROUPS: { key: keyof TechStackInsight; label: string }[] = [
  { key: 'languages', label: 'Ngôn ngữ' },
  { key: 'frameworks', label: 'Framework' },
  { key: 'databases', label: 'Cơ sở dữ liệu' },
  { key: 'cloudDevops', label: 'Cloud/DevOps' },
  { key: 'tools', label: 'Công cụ' },
  { key: 'others', label: 'Khác' },
];

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-2">
    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</h4>
    {children}
  </div>
);

const Chips: React.FC<{ items: string[]; tone?: string }> = ({ items, tone = 'bg-indigo-50 text-indigo-700 border-indigo-100' }) => (
  <div className="flex flex-wrap gap-1.5">
    {items.map((item, index) => (
      <span key={`${item}-${index}`} className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${tone}`}>
        {item}
      </span>
    ))}
  </div>
);

const BulletList: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
    {items.map((item, index) => (
      <li key={`${item}-${index}`}>{item}</li>
    ))}
  </ul>
);

const TechStack: React.FC<{ stack: TechStackInsight }> = ({ stack }) => {
  const groups = TECH_GROUPS.filter((group) => stack[group.key].length > 0);
  if (groups.length === 0) return null;
  return (
    <Section title="Tech stack">
      <div className="grid gap-2 sm:grid-cols-2">
        {groups.map((group) => (
          <div key={group.key}>
            <span className="block text-xs text-slate-400 mb-1">{group.label}</span>
            <Chips items={stack[group.key]} />
          </div>
        ))}
      </div>
    </Section>
  );
};

const FocusAreas: React.FC<{ items: InterviewFocusArea[] }> = ({ items }) => {
  if (items.length === 0) return null;
  return (
    <Section title="Chủ đề phỏng vấn nên tập trung">
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.topic} className="flex items-start gap-2 text-sm">
            <span className={`shrink-0 px-2 py-0.5 rounded-md border text-xs font-semibold ${PRIORITY_STYLE[item.priority]}`}>
              {PRIORITY_LABEL[item.priority]}
            </span>
            <span className="text-slate-700">
              <strong className="font-semibold">{item.topic}</strong>
              {item.reason && <span className="text-slate-500"> — {item.reason}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
};

const Header: React.FC<{ title: string | null; seniority: SeniorityLevel | null; meta: (string | null)[]; summary: string | null }> = ({
  title,
  seniority,
  meta,
  summary,
}) => (
  <div className="space-y-1.5">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-base font-bold text-slate-800">{title ?? 'Chưa xác định vị trí'}</h3>
      {seniority && (
        <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-xs font-semibold">{SENIORITY_LABEL[seniority]}</span>
      )}
      {meta.filter(Boolean).map((item) => (
        <span key={item} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs">
          {item}
        </span>
      ))}
    </div>
    {summary && <p className="text-sm text-slate-600">{summary}</p>}
  </div>
);

const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div data-testid="interview-insights" className="p-5 rounded-2xl border border-slate-100 bg-white shadow-sm space-y-5">
    <div className="flex items-center gap-2 text-sm font-bold text-indigo-700">
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
      Tóm tắt cho buổi phỏng vấn (AI trích xuất)
    </div>
    {children}
  </div>
);

export const JdInsightsPanel: React.FC<{ insights: JdInterviewInsights }> = ({ insights }) => (
  <Wrapper>
    <Header
      title={insights.jobTitle}
      seniority={insights.seniority}
      meta={[
        insights.minYearsOverall !== null ? `≥ ${insights.minYearsOverall} năm` : null,
        insights.workMode ? WORK_MODE_LABEL[insights.workMode] : null,
      ]}
      summary={insights.summary}
    />
    {insights.mustHaveSkills.length > 0 && (
      <Section title="Kỹ năng bắt buộc">
        <Chips items={insights.mustHaveSkills} />
      </Section>
    )}
    {insights.niceToHaveSkills.length > 0 && (
      <Section title="Kỹ năng ưu tiên">
        <Chips items={insights.niceToHaveSkills} tone="bg-emerald-50 text-emerald-700 border-emerald-100" />
      </Section>
    )}
    <TechStack stack={insights.techStack} />
    {insights.domainKnowledge.length > 0 && (
      <Section title="Kiến thức nghiệp vụ">
        <BulletList items={insights.domainKnowledge} />
      </Section>
    )}
    {(insights.softSkills.length > 0 || insights.languageRequirements.length > 0) && (
      <Section title="Kỹ năng mềm & ngoại ngữ">
        <Chips items={[...insights.softSkills, ...insights.languageRequirements]} tone="bg-slate-50 text-slate-700 border-slate-200" />
      </Section>
    )}
    <FocusAreas items={insights.interviewFocusAreas} />
  </Wrapper>
);

export const CvInsightsPanel: React.FC<{ insights: CvInterviewInsights; totalYears: number | null }> = ({ insights, totalYears }) => (
  <Wrapper>
    <Header
      title={insights.currentTitle}
      seniority={insights.seniority}
      meta={[insights.primaryDomain, totalYears !== null ? `${totalYears} năm kinh nghiệm` : null, ...insights.businessDomains]}
      summary={insights.summary}
    />
    <TechStack stack={insights.techStack} />
    {insights.projectHighlights.length > 0 && (
      <Section title="Dự án nổi bật">
        <div className="grid gap-3 sm:grid-cols-2">
          {insights.projectHighlights.map((project) => (
            <div key={project.name} className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 space-y-1.5 text-sm">
              <div className="font-semibold text-slate-800">{project.name}</div>
              <div className="text-xs text-slate-500">
                {[project.role, project.teamSize ? `team ${project.teamSize} người` : null].filter(Boolean).join(' · ')}
              </div>
              {project.technologies.length > 0 && <Chips items={project.technologies} />}
              {project.responsibilities && <p className="text-slate-600">{project.responsibilities}</p>}
              {project.challenges && (
                <p className="text-slate-600">
                  <span className="font-semibold text-slate-700">Thách thức: </span>
                  {project.challenges}
                </p>
              )}
            </div>
          ))}
        </div>
      </Section>
    )}
    {insights.keyAchievements.length > 0 && (
      <Section title="Thành tích chính">
        <BulletList items={insights.keyAchievements} />
      </Section>
    )}
    <div className="grid gap-5 sm:grid-cols-2">
      {insights.strengths.length > 0 && (
        <Section title="Điểm mạnh">
          <BulletList items={insights.strengths} />
        </Section>
      )}
      {insights.gapsToVerify.length > 0 && (
        <Section title="Điểm cần xác minh khi phỏng vấn">
          <BulletList items={insights.gapsToVerify} />
        </Section>
      )}
    </div>
    {(insights.softSkills.length > 0 || insights.languages.length > 0) && (
      <Section title="Kỹ năng mềm & ngoại ngữ">
        <Chips
          items={[...insights.softSkills, ...insights.languages.map((l) => (l.level ? `${l.language} (${l.level})` : l.language))]}
          tone="bg-slate-50 text-slate-700 border-slate-200"
        />
      </Section>
    )}
    <FocusAreas items={insights.interviewFocusAreas} />
  </Wrapper>
);

// Shown when the AI path failed and only keyword matching ran, so users know why the briefing is missing.
export const LexicalModeNotice: React.FC = () => (
  <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50 text-sm text-amber-800">
    AI chưa trích xuất được tài liệu này nên hệ thống chỉ nhận diện kỹ năng theo từ khóa. Hãy thử tải lại sau ít phút để có bản tóm
    tắt đầy đủ cho buổi phỏng vấn.
  </div>
);
