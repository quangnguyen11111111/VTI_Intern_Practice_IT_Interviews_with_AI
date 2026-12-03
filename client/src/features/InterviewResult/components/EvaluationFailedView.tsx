// Tác dụng: Màn kết quả khi AI chấm điểm thất bại (C1): báo rõ câu trả lời vẫn được lưu, hiện điểm SƠ BỘ
//   (0 token, ước tính từ độ phủ ý chính) cho từng câu và nút "Chấm lại bằng AI".
import React from 'react';
import type { InterviewSession, ProvisionalEvaluationItem, Question } from '../../InterviewRoom/types';
import { PHASE_LABEL } from '../../InterviewRoom/constants';

interface Props {
  session: InterviewSession;
  language: 'vi' | 'en';
  retrying: boolean;
  retryError: string | null;
  onRetry: () => void;
}

const qid = (q: Question) => q.id || q._id || '';

const QUALITY_LABEL: Record<ProvisionalEvaluationItem['quality'], { vi: string; en: string; cls: string }> = {
  STRONG: { vi: 'Phủ tốt ý chính', en: 'Covers key points well', cls: 'bg-emerald-500/15 text-emerald-700' },
  OK: { vi: 'Phủ một phần', en: 'Partially covered', cls: 'bg-accent-300/20 text-accent-700' },
  WEAK: { vi: 'Còn thiếu nhiều', en: 'Missing a lot', cls: 'bg-red-500/15 text-red-700' },
  SKIPPED: { vi: 'Bỏ qua', en: 'Skipped', cls: 'bg-surface-3 text-fg-muted' },
};

export const EvaluationFailedView: React.FC<Props> = ({ session, language, retrying, retryError, onRetry }) => {
  const vi = language === 'vi';
  const provisional = session.provisionalEvaluation ?? null;
  const itemById = new Map((provisional?.items ?? []).map((item) => [item.questionId, item]));
  // Chi hien cac cau da duoc dua di cham (co trong diem so bo); phien cu khong co diem so bo thi hien moi cau tru cau ket.
  const questions = (session.questions ?? []).filter((q) =>
    provisional ? itemById.has(qid(q)) : q.kind !== 'CLOSING'
  );

  return (
    <div className="space-y-6">
      <section role="alert" className="rounded-3xl border border-accent-300/70 bg-accent-300/10 p-6">
        <h2 className="text-xl font-bold text-fg">
          {vi ? 'AI chưa chấm được buổi phỏng vấn này' : 'The AI could not grade this interview yet'}
        </h2>
        <p className="mt-2 text-fg-soft">
          {vi
            ? 'Câu trả lời của bạn vẫn được lưu đầy đủ. Bạn có thể bấm "Chấm lại bằng AI" mà không cần trả lời lại.'
            : 'All your answers are saved. You can press "Re-grade with AI" without answering again.'}
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="rounded-xl bg-primary-600 px-6 py-3 font-bold text-white transition hover:bg-primary-700 focus:outline-none focus:ring-4 focus:ring-primary-500/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {retrying ? (vi ? 'Đang gửi yêu cầu…' : 'Sending…') : vi ? 'Chấm lại bằng AI' : 'Re-grade with AI'}
          </button>
          {retryError && <p className="text-sm font-semibold text-red-700">{retryError}</p>}
        </div>
      </section>

      {provisional && (
        <section className="rounded-3xl bg-surface p-6 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-fg">{vi ? 'Điểm sơ bộ' : 'Provisional score'}</h3>
              <p className="text-sm text-fg-muted">
                {vi
                  ? 'Ước tính tự động từ mức độ nhắc tới các ý chính của từng câu, chưa phải điểm chính thức và không có nhận xét chi tiết. Vì chưa kiểm được câu trả lời đúng hay sai, mỗi câu được tối đa 6/10.'
                  : 'Automatic estimate from how many key points each answer mentions. Not an official score and has no detailed feedback. Because correctness is not checked yet, each answer is capped at 6/10.'}
              </p>
            </div>
            <p className="whitespace-nowrap" aria-label={vi ? 'Điểm sơ bộ' : 'Provisional score'}>
              <span className="text-4xl font-black text-fg-soft">{provisional.overallScore}</span>
              <span className="text-lg font-bold text-fg-subtle">/10</span>
            </p>
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-4 text-xl font-bold text-fg">{vi ? 'Câu trả lời của bạn' : 'Your answers'}</h3>
        <ol className="space-y-4">
          {questions.map((q, index) => {
            const item = itemById.get(qid(q));
            const quality = item ? QUALITY_LABEL[item.quality] : null;
            return (
              <li key={qid(q)} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-fg-subtle">
                  <span>{vi ? `Câu ${index + 1}` : `Question ${index + 1}`}</span>
                  {q.kind === 'FOLLOW_UP' && <span>· {vi ? 'Hỏi nối tiếp' : 'Follow-up'}</span>}
                  {q.phase && PHASE_LABEL[q.phase as keyof typeof PHASE_LABEL] && (
                    <span>· {PHASE_LABEL[q.phase as keyof typeof PHASE_LABEL][language]}</span>
                  )}
                </div>
                <p className="mt-2 font-semibold text-fg">{q.content?.[language] || q.content?.en}</p>
                <p className="mt-3 whitespace-pre-wrap rounded-xl border border-line bg-surface-2 p-4 text-fg-soft">
                  {q.candidateAnswer || (vi ? 'Không có câu trả lời' : 'No answer provided')}
                </p>
                {item && quality && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${quality.cls}`}>{quality[language]}</span>
                    <span className="font-semibold text-fg-soft">
                      {vi ? `Sơ bộ: ${item.score}/10` : `Provisional: ${item.score}/10`}
                    </span>
                    {item.missingKeyPoints > 0 && (
                      <span className="text-fg-muted">
                        {vi ? `· Chưa nhắc ${item.missingKeyPoints} ý chính` : `· ${item.missingKeyPoints} key point(s) not mentioned`}
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
};
