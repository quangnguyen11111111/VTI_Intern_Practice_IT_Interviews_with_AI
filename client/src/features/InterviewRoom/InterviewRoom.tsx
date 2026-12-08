// Tác dụng: Bộ chọn phòng phỏng vấn: màn hình chờ khi đang sinh câu / chấm điểm, phiên hội thoại → ConversationRoom,
//   phiên bài thi 5 câu (kiểu cũ) → ExamRoom.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: pages/InterviewRoomPage.tsx.
 * useInterviewSession tải phiên → đang chờ thì InterviewLoadingScreen → có `conversation` thì ConversationRoom (luồng chính)
 * → không có thì ExamRoom (phiên bài thi 5 câu, tự lưu nháp qua useAutosave → POST /progress, nộp qua /submit).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { interviewApi } from '../../services/api/interviewApi';
import { useParams, useNavigate } from 'react-router-dom';
import { useInterviewSession } from './hooks/useInterviewSession';
import { useInterviewTimer } from './hooks/useInterviewTimer';
import { useAutosave } from './hooks/useAutosave';
import { useBeforeUnload } from './hooks/useBeforeUnload';
import { ProgressBar } from './components/ProgressBar';
import { InterviewLoadingScreen } from './components/InterviewLoadingScreen';
import { QuestionNavigator } from './components/QuestionNavigator';
import { QuestionCard } from './components/QuestionCard';
import { computeSessionTimerSeconds } from './constants';
import { ConversationRoom } from './ConversationRoom';
import { webrtcSupported } from './call/useAvatarCall';
import { AbandonSessionControl } from './components/AbandonSessionControl';
import { useT } from '../../i18n/translate';

type SessionState = ReturnType<typeof useInterviewSession>;

// Phong phong van: phien hoi thoai (co conversation) -> ConversationRoom; phien bai thi 5 cau cu -> ExamRoom.
export const InterviewRoom: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { t } = useT();
  const state = useInterviewSession(sessionId || '');
  const { session, isLoading, isGenerating, error, refetch, replaceSession } = state;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin"></div>
        <p className="mt-4 text-fg-muted font-medium">{t('room.loading')}</p>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4">
        <div className="bg-surface p-8 rounded-2xl shadow-sm text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-500/15 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          </div>
          <h2 className="text-xl font-bold text-fg mb-2">{t('room.loadFailed')}</h2>
          <p className="text-fg-muted mb-6">{error || t('room.notFound')}</p>
          <button onClick={() => navigate('/')} className="px-6 py-2.5 bg-primary-600 text-white font-semibold rounded-xl w-full">{t('room.backHome')}</button>
        </div>
      </div>
    );
  }

  if (isGenerating) {
    const isEvaluating = session.status === 'EVALUATING';
    return <InterviewLoadingScreen isEvaluating={isEvaluating} />;
  }

  if (session.conversation) {
    return (
      <ConversationRoom
        sessionId={sessionId || ''}
        session={session}
        onSessionChange={replaceSession}
        onReload={refetch}
        onAbandoned={() => navigate('/history')}
        callEnabled={webrtcSupported()}
      />
    );
  }

  return <ExamRoom sessionId={sessionId || ''} state={state} onAbandoned={() => navigate('/history')} />;
};

// Phien bai thi cu: 5 cau hien cung luc, tu luu nhap, nop mot lan.
const ExamRoom: React.FC<{ sessionId: string; state: SessionState; onAbandoned: () => void }> = ({ sessionId, state, onAbandoned }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { t, lang } = useT();
  const {
    session,
    currentQuestion,
    currentQuestionIndex,
    setCurrentQuestionIndex,
    answers,
    currentAnswer,
    handleAnswerChange,
    totalQuestions,
    answeredCount,
    refetch,
    updateVersion
  } = state;

  const { isSaving, saveError, forceSave } = useAutosave(
    sessionId,
    answers,
    session?.version,
    updateVersion,
    1500,
    session?.status === 'IN_PROGRESS' && !isSubmitting,
  );

  // Enable F5 protection
  useBeforeUnload(session?.status === 'IN_PROGRESS' && !isSubmitting);

  const answeredIndices = (() => {
    const indices = new Set<number>();
    if (session?.questions) {
      session.questions.forEach((q, idx) => {
        const qId = q.id || q._id;
        const answer = answers.find(a => a.questionId === qId);
        if (answer && answer.candidateAnswer.trim().length > 0) {
          indices.add(idx);
        }
      });
    }
    return indices;
  })();

  const submitRef = useRef<((isAutoSubmit?: boolean) => Promise<void>) | null>(null);
  const submitInFlightRef = useRef<Promise<void> | null>(null);
  const submissionSnapshotRef = useRef<{
    expectedVersion: number;
    answers: Array<
      | { questionId: string; state: 'ANSWERED'; candidateAnswer: string }
      | { questionId: string; state: 'SKIPPED' }
    >;
  } | null>(null);
  const totalSeconds = computeSessionTimerSeconds(session?.setupData?.secondsPerQuestion, totalQuestions);
  const { formattedTime, progressRatio, stopTimer } = useInterviewTimer(totalSeconds, session?.createdAt || null, async () => {
    // Auto-submit when time is up
    if (submitRef.current) { await submitRef.current(true); }
  });

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (submitInFlightRef.current) return submitInFlightRef.current;
    if (!isAutoSubmit && session?.questions) {
      const unansweredIndex = session.questions.findIndex((_, idx) => !answeredIndices.has(idx));

      if (unansweredIndex !== -1) {
        setCurrentQuestionIndex(unansweredIndex);
        alert(t('room.exam.unanswered', { number: unansweredIndex + 1 }));
        return;
      }
    }

    const run = async () => {
      setIsSubmitting(true);
      stopTimer();
      try {
        if (!submissionSnapshotRef.current) {
          const expectedVersion = await forceSave();
          const submittedAnswers = (session?.questions ?? []).map((question) => {
            const questionId = question.id || question._id || '';
            const candidateAnswer = answers.find((answer) => answer.questionId === questionId)
              ?.candidateAnswer.trim();
            return candidateAnswer
              ? { questionId, state: 'ANSWERED', candidateAnswer }
              : { questionId, state: 'SKIPPED' };
          }) as NonNullable<typeof submissionSnapshotRef.current>['answers'];
          submissionSnapshotRef.current = { expectedVersion, answers: submittedAnswers };
        }
        const snapshot = submissionSnapshotRef.current;
        if (!snapshot) throw new Error('Submission snapshot is unavailable');
        await interviewApi.submitInterview(
          sessionId,
          snapshot.expectedVersion,
          snapshot.answers
        );
        await refetch();
      } catch {
        setIsSubmitting(false);
        alert(t('room.exam.submitFailed'));
      }
    };
    submitInFlightRef.current = run().finally(() => {
      submitInFlightRef.current = null;
    });
    return submitInFlightRef.current;
  }, [session, answeredIndices, stopTimer, forceSave, sessionId, answers, refetch, setCurrentQuestionIndex, t]);

  useEffect(() => {
    submitRef.current = handleSubmit;
  }, [handleSubmit]);

  if (!session) return null;

  return (
    <div className="min-h-screen bg-canvas p-4 sm:p-6 lg:p-8 flex flex-col">
      <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col gap-6">

        {/* Header Area */}
        <header className="bg-surface rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="w-full sm:w-1/3">
            <ProgressBar total={totalQuestions} completed={answeredCount} />
          </div>

          <div className="flex flex-col items-center w-full sm:w-1/3">
            <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider mb-1">{t('room.exam.timeLeft')}</span>
            <div className={`text-3xl font-black font-mono tracking-tight transition-colors duration-300 ${progressRatio < 0.1 ? 'text-red-600 animate-pulse' : 'text-fg'}`}>
              {formattedTime}
            </div>
          </div>

          <div className="flex justify-end w-full sm:w-1/3 gap-3 items-center">
            {saveError ? (
              <span className="text-xs font-medium text-red-600">{saveError}</span>
            ) : isSaving ? (
              <span className="text-xs font-medium text-fg-subtle flex items-center gap-1">
                <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                {t('room.exam.saving')}
              </span>
            ) : (
              <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7"></path></svg>
                {t('room.exam.saved')}
              </span>
            )}
            {/* M2: bo phien bai thi (khong cham). Phien bai thi khong co "cham phan da tra loi": nop bai voi cau trong la du. */}
            <AbandonSessionControl
              sessionId={sessionId}
              version={session.version}
              lang={lang}
              mainAnswered={null}
              disabled={isSubmitting}
              onDone={() => {
                setIsSubmitting(true);
                stopTimer();
                onAbandoned();
              }}
            />
            <button
              onClick={() => handleSubmit(false)}
              className="px-6 py-2.5 border border-accent-300/70 text-accent-700 hover:bg-accent-300/10 font-bold rounded-xl transition-all shadow-lg shadow-forest-900/10 hover:-translate-y-0.5"
            >
              {t('room.exam.submit')}
            </button>
          </div>
        </header>

        {session.setupData?.fitAssessmentId && (
          <div
            data-testid="interview-intro"
            className="bg-primary-500/15 border border-primary-400/30 rounded-2xl px-5 py-3 text-sm text-primary-700"
          >
            {session.setupData.targetJobTitle
              ? t('room.exam.introWithTitle', { title: session.setupData.targetJobTitle })
              : t('room.exam.intro')}
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex flex-col lg:flex-row gap-6 flex-1">
          {/* Navigator Sidebar */}
          <aside className="w-full lg:w-72 bg-surface rounded-3xl p-6 shadow-sm flex flex-col h-fit">
            <h3 className="text-sm font-bold text-fg-soft uppercase tracking-wider mb-4">{t('room.exam.questionList')}</h3>
            <QuestionNavigator
              totalQuestions={totalQuestions}
              currentIndex={currentQuestionIndex}
              onSelectQuestion={setCurrentQuestionIndex}
              answeredIndices={answeredIndices}
            />

            <div className="mt-8 pt-6 border-t border-line flex flex-col gap-3">
              <div className="flex items-center gap-2 text-sm text-fg-muted font-medium">
                <div className="w-3 h-3 rounded-full bg-primary-600 shadow-sm"></div> {t('room.exam.current')}
              </div>
              <div className="flex items-center gap-2 text-sm text-fg-muted font-medium">
                <div className="w-3 h-3 rounded-full bg-emerald-500/15 border border-emerald-400/40"></div> {t('room.exam.answered')}
              </div>
              <div className="flex items-center gap-2 text-sm text-fg-muted font-medium">
                <div className="w-3 h-3 rounded-full bg-surface border border-line"></div> {t('room.exam.notAnswered')}
              </div>
            </div>
          </aside>

          {/* Question Display */}
          <main className="flex-1 min-h-[500px]">
            {currentQuestion ? (
              <QuestionCard
                key={currentQuestion.id || currentQuestion._id || currentQuestionIndex}
                question={currentQuestion}
                currentAnswer={currentAnswer}
                onAnswerChange={handleAnswerChange}
                index={currentQuestionIndex}
              />
            ) : (
              <div className="h-full bg-surface/80 backdrop-blur-xl rounded-3xl border border-line p-8 flex items-center justify-center">
                <p className="text-fg-muted font-medium">{t('room.exam.pickQuestion')}</p>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
