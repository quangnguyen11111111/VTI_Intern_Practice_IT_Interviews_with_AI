// Tác dụng: Khối "Theo yêu cầu JD": các yêu cầu của JD đã được thể hiện qua câu trả lời hay chưa.
import React from 'react';
import type { InterviewPhase, Question } from '../../InterviewRoom/types';
import { PHASE_LABEL } from '../../InterviewRoom/constants';

interface Props {
  questions: Question[];
  language: 'vi' | 'en';
  jobTitle?: string | null;
}

const PHASE_ORDER: InterviewPhase[] = ['OPENING', 'CV_DEEP_DIVE', 'JD_TECHNICAL', 'SCENARIO'];

function scoreClass(score: number | undefined): string {
  if (score === undefined || score === null) return 'bg-surface-3 text-fg-muted';
  if (score >= 7) return 'bg-emerald-500/15 text-emerald-700';
  if (score >= 5) return 'bg-amber-500/15 text-amber-700';
  return 'bg-red-500/15 text-red-700';
}

// Tong hop ket qua phien JD+CV theo giai doan va theo tung yeu cau JD/du an duoc hoi.
export const JdCoverageSummary: React.FC<Props> = ({ questions, language, jobTitle }) => {
  // Cau ket (CLOSING) khong cham diem; cau noi tiep mang phase cua cau chinh nen tinh chung nhom do.
  const staged = questions.filter((q) => q.phase && q.phase !== 'CLOSING' && q.kind !== 'CLOSING');
  if (staged.length === 0) return null;

  const byPhase = PHASE_ORDER.map((phase) => {
    const items = staged.filter((q) => q.phase === phase);
    const scored = items.filter((q) => typeof q.score === 'number');
    const average = scored.length ? Math.round((scored.reduce((sum, q) => sum + (q.score ?? 0), 0) / scored.length) * 10) / 10 : undefined;
    return { phase, count: items.length, average };
  }).filter((row) => row.count > 0);

  const vi = language === 'vi';
  return (
    <div className="bg-surface rounded-3xl p-6 shadow-sm border border-line" data-testid="jd-coverage-summary">
      <h3 className="text-xl font-bold text-fg mb-1">{vi ? 'Theo yêu cầu JD' : 'Against the JD'}</h3>
      <p className="text-sm text-fg-muted mb-5">
        {vi
          ? `Kết quả theo từng phần của buổi phỏng vấn${jobTitle ? ` cho vị trí ${jobTitle}` : ''}.`
          : `Results for each part of the interview${jobTitle ? ` for the ${jobTitle} position` : ''}.`}
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {byPhase.map((row) => (
          <div key={row.phase} className="rounded-2xl border border-line bg-surface-2 p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">{PHASE_LABEL[row.phase][language]}</div>
            <div className="mt-1 text-2xl font-black text-fg">{row.average !== undefined ? `${row.average}/10` : 'N/A'}</div>
            <div className="text-xs text-fg-subtle">
              {row.count} {vi ? 'câu' : row.count > 1 ? 'questions' : 'question'}
            </div>
          </div>
        ))}
      </div>

      <ul className="space-y-2">
        {staged.map((q, idx) => (
          <li key={q.id || q._id || idx} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-2">
            <span className="text-sm text-fg-soft">
              <span className="font-semibold text-primary-600 mr-2">{q.phase ? PHASE_LABEL[q.phase][language] : ''}</span>
              {q.kind === 'FOLLOW_UP' && (
                <span className="mr-2 text-xs font-semibold text-amber-700">{vi ? '↳ Nối tiếp' : '↳ Follow-up'}</span>
              )}
              {q.kind === 'FOLLOW_UP' ? q.content[language] : q.contextLabel?.[language] || q.content[language]}
            </span>
            <span className={`flex-shrink-0 px-2.5 py-1 rounded-lg text-sm font-bold ${scoreClass(q.score)}`}>
              {typeof q.score === 'number' ? `${q.score}/10` : 'N/A'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
