// Tác dụng: các bong bóng trong khung chat phỏng vấn: câu hỏi của người phỏng vấn (hiệu ứng gõ chữ), câu trả lời của ứng
//   viên, cặp hỏi lại / lời làm rõ (CLARIFY-1, REDIRECT-1), lời chào kết (CLOSE-1).
import React, { useEffect, useState } from 'react';
import type { ClarificationView } from '../../../services/api/interviewApi';
import type { Question } from '../types';
import { PHASE_LABEL } from '../constants';
import type { Lang } from './conversation-utils';

// Hieu ung go chu cho cau hoi moi cua nguoi phong van (P4-12, 0 token). Toi da ~1.5s moi cau.
function useTypewriter(text: string, active: boolean): string {
  const [count, setCount] = useState(active ? 0 : Number.POSITIVE_INFINITY);
  useEffect(() => {
    if (!active) return;
    const step = Math.max(1, Math.ceil(text.length / 75));
    const timer = window.setInterval(() => {
      setCount((value) => {
        const next = value + step;
        if (next >= text.length) window.clearInterval(timer);
        return next;
      });
    }, 20);
    return () => window.clearInterval(timer);
  }, [text.length, active]);
  // Khong con la cau moi nhat (vd ung vien tra loi rat nhanh) -> hien du noi dung.
  return active ? text.slice(0, count) : text;
}

export const InterviewerBubble: React.FC<{
  question: Question;
  lang: Lang;
  animate: boolean;
  topicNumber: number | null;
  // P4-21: nut "Nghe lai" (chi cau hien tai, khi co giong doc).
  onReplay?: () => void;
}> = ({ question, lang, animate, topicNumber, onReplay }) => {
  const content = useTypewriter(question.content[lang], animate);
  const isFollowUp = question.kind === 'FOLLOW_UP';
  return (
    <div className={`flex gap-3 items-start ${isFollowUp ? 'pl-6' : ''}`} data-testid="interviewer-message">
      <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">PV</div>
      <div className="max-w-[85%] bg-surface border border-line rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          {topicNumber !== null && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
              {lang === 'vi' ? `Chủ đề ${topicNumber}` : `Topic ${topicNumber}`}
            </span>
          )}
          {isFollowUp && (
            <span data-testid="follow-up-badge" className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-700">
              {lang === 'vi' ? 'Câu hỏi nối tiếp' : 'Follow-up'}
            </span>
          )}
          {!isFollowUp && question.phase && PHASE_LABEL[question.phase] && (
            <span data-testid="question-phase" className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary-500/15 text-primary-700">
              {PHASE_LABEL[question.phase][lang]}
            </span>
          )}
          {!isFollowUp && question.contextLabel?.[lang] && (
            <span data-testid="question-context" className="text-xs text-fg-muted">
              {question.contextLabel[lang]}
            </span>
          )}
          {onReplay && (
            <button
              type="button"
              data-testid="replay-button"
              onClick={onReplay}
              className="ml-auto text-xs font-semibold text-primary-700 hover:underline"
            >
              {lang === 'vi' ? 'Nghe lại' : 'Replay'}
            </button>
          )}
        </div>
        {question.interviewerLead?.[lang] && <p className="text-sm text-fg-muted mb-1.5">{question.interviewerLead[lang]}</p>}
        <p className="text-fg font-medium leading-relaxed whitespace-pre-line">{content}</p>
      </div>
    </div>
  );
};

export const CandidateBubble: React.FC<{ answer: string | undefined; lang: Lang }> = ({ answer, lang }) => (
  <div className="flex justify-end" data-testid="candidate-message">
    <div className="max-w-[85%] bg-primary-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm">
      {answer ? (
        <p className="whitespace-pre-line leading-relaxed">{answer}</p>
      ) : (
        <p className="italic opacity-80">{lang === 'vi' ? '(Bỏ qua câu này)' : '(Skipped)'}</p>
      )}
    </div>
  </div>
);

// CLARIFY-1: mot lan ung vien hoi lai + loi lam ro cua nguoi phong van (nam duoi cau hoi tuong ung).
// REDIRECT-1: outcome REDIRECTED = cau tra loi lac de + loi keo lai ve cau hoi (nhan rieng, nut giu nguyen cau tra loi).
export const ClarificationExchange: React.FC<{
  item: ClarificationView;
  lang: Lang;
  // Chi lan hoi lai cuoi cung cua cau dang hoi, do server tu nhan ra (AUTO): cho gui lai nhu cau tra loi.
  onSendAsAnswer?: () => void;
  disabled?: boolean;
}> = ({ item, lang, onSendAsAnswer, disabled }) => (
  <>
    <div className="flex justify-end" data-testid="clarification-ask">
      <div className="max-w-[85%] bg-primary-500/15 text-fg rounded-2xl rounded-tr-sm px-4 py-3 border border-primary-400/30">
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary-700 mb-1">
          {item.outcome === 'REDIRECTED'
            ? lang === 'vi'
              ? 'Câu trả lời của bạn'
              : 'Your answer'
            : lang === 'vi'
              ? 'Bạn hỏi lại'
              : 'You asked'}
        </p>
        <p className="whitespace-pre-line leading-relaxed">{item.ask}</p>
        {onSendAsAnswer && (
          <button
            type="button"
            data-testid="send-as-answer"
            disabled={disabled}
            onClick={onSendAsAnswer}
            className="mt-2 text-xs font-semibold text-primary-700 hover:underline disabled:opacity-50"
          >
            {item.outcome === 'REDIRECTED'
              ? lang === 'vi'
                ? 'Giữ nguyên câu trả lời này'
                : 'Keep this answer as it is'
              : lang === 'vi'
                ? 'Đây là câu trả lời của tôi, gửi như câu trả lời'
                : 'This was my answer, send it as an answer'}
          </button>
        )}
      </div>
    </div>
    <div className="flex gap-3 items-start pl-6" data-testid="clarification-reply">
      <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">PV</div>
      <div className="max-w-[85%] bg-surface border border-line rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle mb-1">
          {item.outcome === 'REDIRECTED'
            ? lang === 'vi'
              ? 'Quay lại câu hỏi'
              : 'Back to the question'
            : item.outcome === 'DECLINED'
            ? lang === 'vi'
              ? 'Không gợi ý đáp án'
              : 'No hints'
            : lang === 'vi'
              ? 'Làm rõ câu hỏi'
              : 'Clarification'}
        </p>
        <p className="text-fg leading-relaxed whitespace-pre-line">{item.reply[lang]}</p>
      </div>
    </div>
  </>
);

// CLOSE-1: loi cuoi cua nguoi phong van sau cau ket (tra loi cau hoi cua ung vien neu co + chao ket).
export const InterviewerReplyBubble: React.FC<{ text: string; lang: Lang }> = ({ text, lang }) => (
  <div className="flex gap-3 items-start" data-testid="interviewer-farewell">
    <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">PV</div>
    <div className="max-w-[85%] bg-surface border border-line rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle mb-1">
        {lang === 'vi' ? 'Kết thúc buổi phỏng vấn' : 'End of the interview'}
      </p>
      <p className="text-fg leading-relaxed whitespace-pre-line">{text}</p>
    </div>
  </div>
);
