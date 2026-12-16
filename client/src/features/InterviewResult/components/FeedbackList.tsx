// Tác dụng: Danh sách nhận xét chi tiết cho từng câu trả lời, kèm ý chính đã nêu / còn thiếu (Phase 4) khi phiên đã chấm xong.
import React from 'react';
import type { Question } from '../../InterviewRoom/types';
import { PHASE_LABEL } from '../../InterviewRoom/constants';
import { translate } from '../../../i18n/translate';

interface Props {
  questions: Question[];
  language: 'vi' | 'en';
}

const qid = (q: Question) => q.id || q._id || '';

const scoreText = (q: Question) => (typeof q.score === 'number' ? `${q.score}/10` : 'N/A');

// Phase 4: y chinh da neu / con thieu. Do may doi chieu tu khoa (0 token) nen chi la goi y, khong phai diem.
const KeyPointReview: React.FC<{ q: Question; language: 'vi' | 'en' }> = ({ q, language }) => {
  const review = q.keyPointReview;
  if (!review || review.covered.length + review.missing.length === 0) return null;
  const label = (item: { en: string; vi: string }) => item[language] || item.en;
  // F-01 (30/11/2026): y con thieu ma cau tra loi co dau hieu noi sai (trung "phat bieu sai hay gap").
  const wrongKeys = new Set((review.misconception ?? []).map((item) => item.en));
  return (
    <div data-testid="key-point-review" className="rounded-xl p-4 border border-line bg-surface">
      <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider mb-2 block">
        {language === 'vi'
          ? `Ý chính: đã nêu ${review.covered.length}/${review.covered.length + review.missing.length}`
          : `Key points: covered ${review.covered.length}/${review.covered.length + review.missing.length}`}
      </span>
      <ul className="space-y-1 text-sm">
        {review.covered.map((item, i) => (
          <li key={`c${i}`} data-testid="key-point-covered" className="flex gap-2 text-emerald-700">
            <span aria-hidden="true">✓</span>
            <span>{label(item)}</span>
          </li>
        ))}
        {review.missing.map((item, i) => (
          <li key={`m${i}`} data-testid="key-point-missing" className="flex gap-2 text-amber-800">
            <span aria-hidden="true">○</span>
            <span>
              <span className="sr-only">{language === 'vi' ? 'Còn thiếu: ' : 'Missing: '}</span>
              {label(item)}
              {wrongKeys.has(item.en) && (
                <span data-testid="key-point-misconception" className="ml-1 text-xs font-semibold text-red-700">
                  {language === 'vi' ? '(có dấu hiệu nói chưa đúng, nên ôn lại)' : '(possible misconception, worth reviewing)'}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-fg-subtle">
        {language === 'vi'
          ? 'Đối chiếu tự động theo từ khoá, chỉ để gợi ý ôn tập; điểm chính thức là điểm AI chấm ở trên.'
          : 'Automatic keyword matching, for revision hints only; the official score is the AI score above.'}
      </p>
    </div>
  );
};

// SCORE-1 (ADR 006): diem AI va bo doi chieu 0 token lech manh -> ghi chu trung tinh, khong doi diem.
const ScoreCheckNote: React.FC<{ q: Question; language: 'vi' | 'en' }> = ({ q, language }) => {
  if (!q.scoreCheckFlag) return null;
  return (
    <div data-testid="score-check-note" role="note" className="rounded-xl p-3 border border-amber-400/40 bg-amber-500/10 text-sm">
      <span className="font-semibold text-amber-800">{translate(language, 'result.feedback.scoreCheck.title')}</span>
      <p className="mt-1 text-amber-800">{translate(language, `result.feedback.scoreCheck.${q.scoreCheckFlag}`)}</p>
    </div>
  );
};

const AnswerAndFeedback: React.FC<{ q: Question; language: 'vi' | 'en' }> = ({ q, language }) => (
  <>
    <ScoreCheckNote q={q} language={language} />
    <div className="bg-surface-2 rounded-xl p-4 border border-line">
      <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider mb-2 block">
        {language === 'vi' ? 'Câu trả lời của bạn' : 'Your Answer'}
      </span>
      <p className="text-fg-soft whitespace-pre-wrap">
        {q.candidateAnswer || (language === 'vi' ? 'Không có câu trả lời' : 'No answer provided')}
      </p>
    </div>
    <div className="bg-emerald-500/15 rounded-xl p-4 border border-emerald-400/40">
      <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2 block">
        {language === 'vi' ? 'Nhận xét từ AI (Feedback)' : 'AI Feedback'}
      </span>
      <p className="text-emerald-700 whitespace-pre-wrap">
        {q.feedback?.[language] || q.feedback?.en || (language === 'vi' ? 'Không có nhận xét' : 'No feedback')}
      </p>
    </div>
    <KeyPointReview q={q} language={language} />
  </>
);

// Phien hoi thoai: cau noi tiep hien ngay duoi cau chinh cua no; cau ket (cau hoi nguoc cua ung vien)
// hien rieng o cuoi, khong cham diem. Phien bai thi cu: danh sach phang nhu truoc.
export const FeedbackList: React.FC<Props> = ({ questions, language }) => {
  if (questions.length === 0) {
    return <div className="text-fg-muted text-center">{translate(language, 'result.feedback.empty')}</div>;
  }

  const sorted = [...questions].sort((a, b) => a.order - b.order);
  const followUpsByParent = new Map<string, Question[]>();
  for (const q of sorted) {
    if (q.kind === 'FOLLOW_UP' && q.parentQuestionId) {
      followUpsByParent.set(q.parentQuestionId, [...(followUpsByParent.get(q.parentQuestionId) ?? []), q]);
    }
  }
  const knownIds = new Set(sorted.map(qid));
  const topLevel = sorted.filter(
    (q) => q.kind !== 'CLOSING' && !(q.kind === 'FOLLOW_UP' && q.parentQuestionId && knownIds.has(q.parentQuestionId))
  );
  const closing = sorted.filter((q) => q.kind === 'CLOSING');

  return (
    <div className="space-y-6">
      {topLevel.map((q, idx) => (
        <div key={qid(q) || idx} className="bg-surface rounded-2xl shadow-sm border border-line p-6 flex flex-col gap-4">
          <div className="flex justify-between items-start gap-4">
            <h4 className="font-bold text-fg text-lg">
              <span className="text-primary-600 mr-2">
                {language === 'vi' ? 'Câu' : 'Question'} {idx + 1}:
              </span>
              {q.content[language] || q.content.en}
              {(q.phase || q.contextLabel) && (
                <span className="mt-2 flex flex-wrap items-center gap-2 text-sm font-medium text-fg-muted" data-testid="feedback-context">
                  {q.phase && PHASE_LABEL[q.phase] && (
                    <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase bg-primary-500/15 text-primary-700">
                      {PHASE_LABEL[q.phase][language]}
                    </span>
                  )}
                  {q.contextLabel?.[language] && <span>{q.contextLabel[language]}</span>}
                </span>
              )}
            </h4>
            <div className="flex-shrink-0 px-3 py-1 bg-primary-500/15 text-primary-700 font-bold rounded-lg border border-primary-400/30">
              {scoreText(q)}
            </div>
          </div>

          <AnswerAndFeedback q={q} language={language} />

          {(followUpsByParent.get(qid(q)) ?? []).map((f) => (
            <div key={qid(f)} data-testid="feedback-follow-up" className="ml-4 pl-4 border-l-2 border-amber-400/40 flex flex-col gap-3">
              <div className="flex justify-between items-start gap-4">
                <p className="font-semibold text-fg-soft">
                  <span className="mr-2 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500/15 text-amber-700">
                    {language === 'vi' ? 'Câu hỏi nối tiếp' : 'Follow-up'}
                  </span>
                  {f.content[language] || f.content.en}
                </p>
                <div className="flex-shrink-0 px-3 py-1 bg-amber-500/15 text-amber-700 font-bold rounded-lg border border-amber-400/40">
                  {scoreText(f)}
                </div>
              </div>
              <AnswerAndFeedback q={f} language={language} />
            </div>
          ))}
        </div>
      ))}

      {closing.map((q) => (
        <div key={qid(q)} data-testid="feedback-closing" className="bg-surface rounded-2xl shadow-sm border border-line p-6 flex flex-col gap-3">
          <h4 className="font-bold text-fg">
            {language === 'vi' ? 'Câu hỏi bạn đặt cho nhà tuyển dụng' : 'Your questions for the interviewer'}
            <span className="ml-2 text-xs font-medium text-fg-subtle">{language === 'vi' ? '(không tính điểm)' : '(not scored)'}</span>
          </h4>
          <p className="text-fg-soft whitespace-pre-wrap">
            {q.candidateAnswer || (language === 'vi' ? 'Bạn không đặt câu hỏi nào.' : 'You did not ask any question.')}
          </p>
          {/* CLOSE-1: loi tra loi + chao ket cua nguoi phong van */}
          {q.interviewerReply?.[language] && (
            <p data-testid="feedback-closing-reply" className="text-sm text-fg-muted border-l-2 border-primary-400/40 pl-3 whitespace-pre-wrap">
              <span className="font-semibold text-fg">{language === 'vi' ? 'Người phỏng vấn: ' : 'Interviewer: '}</span>
              {q.interviewerReply[language]}
            </p>
          )}
        </div>
      ))}
    </div>
  );
};
