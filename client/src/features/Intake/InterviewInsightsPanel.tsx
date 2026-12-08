// Tác dụng: Khối gợi ý phỏng vấn rút ra từ JD và CV (điểm cần chú ý).
import React from 'react';
import type { CvInterviewInsights, InterviewFocusArea, JdInterviewInsights, SeniorityLevel, TechStackInsight } from '../../types/intake';
import { useT } from '../../i18n/translate';

const SENIORITY_LABEL: Record<SeniorityLevel, string> = {
  INTERN: 'Intern',
  FRESHER: 'Fresher',
  JUNIOR: 'Junior',
  MIDDLE: 'Middle',
  SENIOR: 'Senior',
  LEAD: 'Lead',
  MANAGER: 'Manager',
};

const PRIORITY_STYLE: Record<InterviewFocusArea['priority'], string> = {
  HIGH: 'bg-rose-500/15 text-rose-700 border-rose-400/40',
  MEDIUM: 'bg-amber-500/15 text-amber-700 border-amber-400/40',
  LOW: 'bg-surface-2 text-fg-muted border-line',
};
const TECH_GROUPS: (keyof TechStackInsight)[] = ['languages', 'frameworks', 'databases', 'cloudDevops', 'tools', 'others'];

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-2">
    <h4 className="text-xs font-bold uppercase tracking-wider text-fg-muted">{title}</h4>
    {children}
  </div>
);

const Chips: React.FC<{ items: string[]; tone?: string }> = ({ items, tone = 'bg-primary-500/15 text-primary-700 border-primary-400/30' }) => (
  <div className="flex flex-wrap gap-1.5">
    {items.map((item, index) => (
      <span key={`${item}-${index}`} className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${tone}`}>
        {item}
      </span>
    ))}
  </div>
);

const BulletList: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="list-disc pl-5 space-y-1 text-sm text-fg-soft">
    {items.map((item, index) => (
      <li key={`${item}-${index}`}>{item}</li>
    ))}
  </ul>
);

const TechStack: React.FC<{ stack: TechStackInsight }> = ({ stack }) => {
  const { t } = useT();
  const groups = TECH_GROUPS.filter((group) => stack[group].length > 0);
  if (groups.length === 0) return null;
  return (
    <Section title={t('intake.insights.techStack')}>
      <div className="grid gap-2 sm:grid-cols-2">
        {groups.map((group) => (
          <div key={group}>
            <span className="block text-xs text-fg-subtle mb-1">{t(`intake.insights.tech.${group}`)}</span>
            <Chips items={stack[group]} />
          </div>
        ))}
      </div>
    </Section>
  );
};

const FocusAreas: React.FC<{ items: InterviewFocusArea[] }> = ({ items }) => {
  const { t } = useT();
  if (items.length === 0) return null;
  return (
    <Section title={t('intake.insights.focusAreas')}>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.topic} className="flex items-start gap-2 text-sm">
            <span className={`shrink-0 px-2 py-0.5 rounded-md border text-xs font-semibold ${PRIORITY_STYLE[item.priority]}`}>
              {t(`intake.insights.priority.${item.priority}`)}
            </span>
            <span className="text-fg-soft">
              <strong className="font-semibold">{item.topic}</strong>
              {item.reason && <span className="text-fg-muted"> — {item.reason}</span>}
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
}) => {
  const { t } = useT();
  return (
  <div className="space-y-1.5">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-base font-bold text-fg">{title ?? t('intake.insights.unknownTitle')}</h3>
      {seniority && (
        <span className="px-2 py-0.5 rounded-md bg-primary-600 text-white text-xs font-semibold">{SENIORITY_LABEL[seniority]}</span>
      )}
      {meta.filter(Boolean).map((item) => (
        <span key={item} className="px-2 py-0.5 rounded-md bg-surface-3 text-fg-muted text-xs">
          {item}
        </span>
      ))}
    </div>
    {summary && <p className="text-sm text-fg-muted">{summary}</p>}
  </div>
  );
};

const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useT();
  return (
  <div data-testid="interview-insights" className="p-5 rounded-2xl border border-line bg-surface shadow-sm space-y-5">
    <div className="flex items-center gap-2 text-sm font-bold text-primary-700">
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
      {t('intake.insights.title')}
    </div>
    {children}
  </div>
  );
};

export const JdInsightsPanel: React.FC<{ insights: JdInterviewInsights }> = ({ insights }) => {
  const { t } = useT();
  return (
  <Wrapper>
    <Header
      title={insights.jobTitle}
      seniority={insights.seniority}
      meta={[
        insights.minYearsOverall !== null ? t('intake.insights.minYears', { years: insights.minYearsOverall }) : null,
        insights.workMode ? t(`intake.insights.workMode.${insights.workMode}`) : null,
      ]}
      summary={insights.summary}
    />
    {insights.mustHaveSkills.length > 0 && (
      <Section title={t('intake.insights.mustHave')}>
        <Chips items={insights.mustHaveSkills} />
      </Section>
    )}
    {insights.niceToHaveSkills.length > 0 && (
      <Section title={t('intake.insights.niceToHave')}>
        <Chips items={insights.niceToHaveSkills} tone="bg-emerald-500/15 text-emerald-700 border-emerald-400/40" />
      </Section>
    )}
    <TechStack stack={insights.techStack} />
    {insights.domainKnowledge.length > 0 && (
      <Section title={t('intake.insights.domainKnowledge')}>
        <BulletList items={insights.domainKnowledge} />
      </Section>
    )}
    {(insights.softSkills.length > 0 || insights.languageRequirements.length > 0) && (
      <Section title={t('intake.insights.softAndLanguages')}>
        <Chips items={[...insights.softSkills, ...insights.languageRequirements]} tone="bg-surface-2 text-fg-soft border-line" />
      </Section>
    )}
    <FocusAreas items={insights.interviewFocusAreas} />
  </Wrapper>
  );
};

export const CvInsightsPanel: React.FC<{ insights: CvInterviewInsights; totalYears: number | null }> = ({ insights, totalYears }) => {
  const { t } = useT();
  return (
  <Wrapper>
    <Header
      title={insights.currentTitle}
      seniority={insights.seniority}
      meta={[insights.primaryDomain, totalYears !== null ? t('intake.insights.totalYears', { years: totalYears }) : null, ...insights.businessDomains]}
      summary={insights.summary}
    />
    <TechStack stack={insights.techStack} />
    {insights.projectHighlights.length > 0 && (
      <Section title={t('intake.insights.projects')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {insights.projectHighlights.map((project) => (
            <div key={project.name} className="p-3 rounded-xl border border-line bg-surface-2/60 space-y-1.5 text-sm">
              <div className="font-semibold text-fg">{project.name}</div>
              <div className="text-xs text-fg-muted">
                {[project.role, project.teamSize ? t('intake.insights.teamSize', { count: project.teamSize }) : null].filter(Boolean).join(' · ')}
              </div>
              {project.technologies.length > 0 && <Chips items={project.technologies} />}
              {project.responsibilities && <p className="text-fg-muted">{project.responsibilities}</p>}
              {project.challenges && (
                <p className="text-fg-muted">
                  <span className="font-semibold text-fg-soft">{t('intake.insights.challenges')}</span>
                  {project.challenges}
                </p>
              )}
            </div>
          ))}
        </div>
      </Section>
    )}
    {insights.keyAchievements.length > 0 && (
      <Section title={t('intake.insights.achievements')}>
        <BulletList items={insights.keyAchievements} />
      </Section>
    )}
    <div className="grid gap-5 sm:grid-cols-2">
      {insights.strengths.length > 0 && (
        <Section title={t('intake.insights.strengths')}>
          <BulletList items={insights.strengths} />
        </Section>
      )}
      {insights.gapsToVerify.length > 0 && (
        <Section title={t('intake.insights.gapsToVerify')}>
          <BulletList items={insights.gapsToVerify} />
        </Section>
      )}
    </div>
    {(insights.softSkills.length > 0 || insights.languages.length > 0) && (
      <Section title={t('intake.insights.softAndLanguages')}>
        <Chips
          items={[...insights.softSkills, ...insights.languages.map((l) => (l.level ? `${l.language} (${l.level})` : l.language))]}
          tone="bg-surface-2 text-fg-soft border-line"
        />
      </Section>
    )}
    <FocusAreas items={insights.interviewFocusAreas} />
  </Wrapper>
  );
};

// Shown when the AI path failed and only keyword matching ran, so users know why the briefing is missing.
export const LexicalModeNotice: React.FC = () => {
  const { t } = useT();
  return (
    <div className="p-4 rounded-2xl border border-amber-400/40 bg-amber-500/15 text-sm text-amber-700">
      {t('intake.insights.lexicalNotice')}
    </div>
  );
};
