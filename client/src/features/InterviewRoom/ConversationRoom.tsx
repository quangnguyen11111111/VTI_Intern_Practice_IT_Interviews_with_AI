import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { interviewApi } from '../../services/api/interviewApi';
import type { InterviewSession, Question } from './types';
import { DEFAULT_SECONDS_PER_QUESTION, PHASE_LABEL, TURN_WARNING_SECONDS } from './constants';
import { useBeforeUnload } from './hooks/useBeforeUnload';

interface ConversationRoomProps {
  sessionId: string;
  session: InterviewSession;
  // Cap nhat session cuc bo sau moi luot.
  onSessionChange: (next: InterviewSession) => void;
  // Tai lai session tu server (khi xung dot phien ban / gui lap).
  onReload: () => Promise<void> | void;
}

type Lang = 'vi' | 'en';

const qid = (q: Question): string => q.id || q._id || '';

const draftKey = (sessionId: string, questionId: string) => `conversation_${sessionId}_${questionId}_draft`;

const errorCode = (error: unknown): string | undefined => {
  if (error && typeof error === 'object') {
    const cause = (error as { cause?: unknown }).cause;
    if (cause && typeof cause === 'object' && typeof (cause as { code?: unknown }).code === 'string') {
      return (cause as { code: string }).code;
    }
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
};

const RELOAD_CODES = new Set(['STATE_CONFLICT', 'VERSION_CONFLICT', 'IDEMPOTENCY_CONFLICT']);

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

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const InterviewerBubble: React.FC<{ question: Question; lang: Lang; animate: boolean; topicNumber: number | null }> = ({
  question,
  lang,
  animate,
  topicNumber,
}) => {
  const content = useTypewriter(question.content[lang], animate);
  const isFollowUp = question.kind === 'FOLLOW_UP';
  return (
    <div className={`flex gap-3 items-start ${isFollowUp ? 'pl-6' : ''}`} data-testid="interviewer-message">
      <div className="w-9 h-9 shrink-0 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">
        PV
      </div>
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
        </div>
        {question.interviewerLead?.[lang] && <p className="text-sm text-fg-muted mb-1.5">{question.interviewerLead[lang]}</p>}
        <p className="text-fg font-medium leading-relaxed whitespace-pre-line">{content}</p>
      </div>
    </div>
  );
};

const CandidateBubble: React.FC<{ answer: string | undefined; lang: Lang }> = ({ answer, lang }) => (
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

interface ComposerProps {
  sessionId: string;
  questionId: string;
  isClosing: boolean;
  lang: Lang;
  pending: boolean;
  expired: boolean;
  error: string | null;
  onSend: (text: string, skipped: boolean) => void;
}

// O nhap cau tra loi cho MOT luot (key theo questionId): nhap nhap luu sessionStorage, het gio tu gui.
const AnswerComposer: React.FC<ComposerProps> = ({ sessionId, questionId, isClosing, lang, pending, expired, error, onSend }) => {
  const [draft, setDraft] = useState(() => sessionStorage.getItem(draftKey(sessionId, questionId)) ?? '');
  const autoSentRef = useRef(false);

  const updateDraft = (value: string) => {
    setDraft(value);
    sessionStorage.setItem(draftKey(sessionId, questionId), value);
  };

  useEffect(() => {
    if (!expired || pending || autoSentRef.current) return;
    autoSentRef.current = true;
    const text = draft.trim();
    onSend(text, text.length === 0);
  }, [expired, pending, draft, onSend]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (draft.trim()) onSend(draft.trim(), false);
    }
  };

  return (
    <footer className="bg-surface rounded-3xl p-4 shadow-sm flex flex-col gap-3">
      <textarea
        data-testid="answer-input"
        value={draft}
        onChange={(e) => updateDraft(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={pending}
        rows={4}
        maxLength={5000}
        placeholder={
          isClosing
            ? lang === 'vi'
              ? 'Bạn có thể đặt câu hỏi cho nhà tuyển dụng (không tính điểm)...'
              : 'Ask the interviewer anything (not scored)...'
            : lang === 'vi'
              ? 'Trả lời như khi phỏng vấn thật...'
              : 'Answer as you would in a real interview...'
        }
        className="w-full bg-surface-2 border border-line rounded-2xl p-4 text-fg-soft resize-none focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/10 focus:border-primary-400 disabled:opacity-60"
      />
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-fg-subtle">
          {draft.length > 0 ? `${draft.length} ký tự · ` : ''}Ctrl + Enter {lang === 'vi' ? 'để gửi' : 'to send'}
        </span>
        <div className="flex gap-2">
          <button
            data-testid="skip-button"
            onClick={() => onSend('', true)}
            disabled={pending}
            className="px-4 py-2.5 rounded-xl font-semibold text-fg-muted bg-surface-3 hover:bg-surface-4 disabled:opacity-50"
          >
            {isClosing ? (lang === 'vi' ? 'Không có câu hỏi' : 'No questions') : lang === 'vi' ? 'Bỏ qua' : 'Skip'}
          </button>
          <button
            data-testid="send-button"
            onClick={() => onSend(draft.trim(), false)}
            disabled={pending || draft.trim().length === 0}
            className="px-5 py-2.5 rounded-xl font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
          >
            {isClosing ? (lang === 'vi' ? 'Gửi & kết thúc' : 'Send & finish') : lang === 'vi' ? 'Gửi câu trả lời' : 'Send answer'}
          </button>
        </div>
      </div>
    </footer>
  );
};

// Phong phong van hoi thoai: nguoi phong van hoi tung cau, cau tiep theo do cau tra loi truoc quyet dinh.
export const ConversationRoom: React.FC<ConversationRoomProps> = ({ sessionId, session, onSessionChange, onReload }) => {
  const [lang, setLang] = useState<Lang>(session.setupData?.language === 'EN' ? 'en' : 'vi');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Chi cau hoi vua nhan trong lan lam viec nay moi co hieu ung go chu (tai lai trang thi hien ngay).
  const [animatedId, setAnimatedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const questions = useMemo(
    () => [...(session.questions ?? [])].sort((a, b) => a.order - b.order),
    [session.questions]
  );
  const topicNumbers = useMemo(() => {
    const map = new Map<string, number>();
    let count = 0;
    for (const q of questions) {
      if (q.kind === 'MAIN') {
        count += 1;
        map.set(qid(q), count);
      }
    }
    return map;
  }, [questions]);

  const conversation = session.conversation;
  const currentId = conversation?.currentQuestionId ?? null;
  const current = questions.find((q) => qid(q) === currentId) ?? null;

  useBeforeUnload(session.status === 'IN_PROGRESS');

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [questions.length, pending]);

  const send = useCallback(
    async (text: string, skipped: boolean) => {
      if (!current || pending) return;
      const questionId = qid(current);
      const isSkipped = skipped || text.length === 0;
      setPending(true);
      setError(null);
      try {
        const result = await interviewApi.answerTurn(sessionId, {
          expectedVersion: session.version,
          questionId,
          candidateAnswer: isSkipped ? undefined : text,
          skipped: isSkipped,
        });
        sessionStorage.removeItem(draftKey(sessionId, questionId));
        if (result.replayed) {
          await onReload();
          return;
        }
        const answeredAt = new Date().toISOString();
        const nextQuestions: Question[] = questions.map((q) =>
          qid(q) === questionId ? { ...q, candidateAnswer: isSkipped ? undefined : text, answeredAt } : q
        );
        if (result.nextQuestion) {
          nextQuestions.push(result.nextQuestion as Question);
          setAnimatedId((result.nextQuestion as Question).id ?? null);
        }
        onSessionChange({
          ...session,
          status: result.status,
          version: result.version,
          conversation: result.conversation,
          questions: nextQuestions,
        });
      } catch (err) {
        const code = errorCode(err);
        if (code && RELOAD_CODES.has(code)) {
          setError('Phiên phỏng vấn vừa thay đổi, đang tải lại...');
          await onReload();
        } else {
          setError(err instanceof Error && err.message ? err.message : 'Không gửi được câu trả lời. Vui lòng thử lại.');
        }
      } finally {
        setPending(false);
      }
    },
    [current, pending, sessionId, session, questions, onSessionChange, onReload]
  );

  // Dong ho TUNG LUOT (P4-14): tinh tu luc cau hoi duoc dat ra (askedAt tu server).
  const secondsPerTurn = session.setupData?.secondsPerQuestion ?? DEFAULT_SECONDS_PER_QUESTION;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const askedAtMs = current?.askedAt ? new Date(current.askedAt).getTime() : null;
  const remaining = askedAtMs ? Math.max(0, Math.ceil((askedAtMs + secondsPerTurn * 1000 - now) / 1000)) : secondsPerTurn;

  const progressLabel =
    conversation?.stage === 'CLOSING'
      ? lang === 'vi'
        ? 'Kết thúc buổi phỏng vấn'
        : 'Wrapping up'
      : lang === 'vi'
        ? `Chủ đề ${conversation?.mainAsked ?? 1}/${conversation?.mainTotal ?? 5}`
        : `Topic ${conversation?.mainAsked ?? 1}/${conversation?.mainTotal ?? 5}`;

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 flex flex-col">
      <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col gap-4">
        <header className="bg-surface rounded-3xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-fg-subtle uppercase tracking-wider">
              {lang === 'vi' ? 'Phỏng vấn trực tiếp' : 'Live interview'}
            </p>
            <p data-testid="conversation-progress" className="text-lg font-bold text-fg">
              {progressLabel}
            </p>
            {conversation && conversation.followUpsUsed > 0 && (
              <p className="text-xs text-fg-muted">
                {lang === 'vi'
                  ? `Đã hỏi nối tiếp ${conversation.followUpsUsed} lần`
                  : `${conversation.followUpsUsed} follow-up question(s)`}
              </p>
            )}
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider">
              {lang === 'vi' ? 'Thời gian câu này' : 'Time for this turn'}
            </span>
            <span
              data-testid="turn-timer"
              className={`text-2xl font-black font-mono ${remaining <= TURN_WARNING_SECONDS ? 'text-red-600 animate-pulse' : 'text-fg'}`}
            >
              {formatSeconds(remaining)}
            </span>
          </div>
          <div className="bg-surface-3 p-1 rounded-lg inline-flex">
            {(['vi', 'en'] as const).map((value) => (
              <button
                key={value}
                onClick={() => setLang(value)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold ${lang === value ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted'}`}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        {session.setupData?.fitAssessmentId && (
          <div data-testid="interview-intro" className="bg-primary-500/15 border border-primary-400/30 rounded-2xl px-5 py-3 text-sm text-primary-700">
            Buổi phỏng vấn mô phỏng
            {session.setupData.targetJobTitle ? ` cho vị trí ${session.setupData.targetJobTitle}` : ''} dựa trên JD và CV của bạn.
            Người phỏng vấn sẽ hỏi tiếp dựa trên câu trả lời của bạn.
          </div>
        )}

        <main className="flex-1 bg-surface-3/60 rounded-3xl p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto" data-testid="transcript">
          {questions.map((question) => {
            const id = qid(question);
            const answered = !!question.answeredAt || (!!question.candidateAnswer && id !== currentId);
            return (
              <React.Fragment key={id}>
                <InterviewerBubble
                  question={question}
                  lang={lang}
                  animate={id === animatedId}
                  topicNumber={topicNumbers.get(id) ?? null}
                />
                {answered && <CandidateBubble answer={question.candidateAnswer} lang={lang} />}
              </React.Fragment>
            );
          })}
          {pending && (
            <div data-testid="interviewer-thinking" className="flex gap-3 items-center text-sm text-fg-muted">
              <div className="w-9 h-9 rounded-full bg-primary-600/80 text-white flex items-center justify-center text-xs font-bold">PV</div>
              <span className="animate-pulse">{lang === 'vi' ? 'Người phỏng vấn đang suy nghĩ…' : 'The interviewer is thinking…'}</span>
            </div>
          )}
          <div ref={bottomRef} />
        </main>

        {current && (
          <AnswerComposer
            key={qid(current)}
            sessionId={sessionId}
            questionId={qid(current)}
            isClosing={current.kind === 'CLOSING'}
            lang={lang}
            pending={pending}
            expired={!!askedAtMs && remaining === 0}
            error={error}
            onSend={(text, skipped) => void send(text, skipped)}
          />
        )}
      </div>
    </div>
  );
};
