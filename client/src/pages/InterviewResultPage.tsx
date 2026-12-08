// Tác dụng: Trang kết quả một buổi phỏng vấn (route /interview/:sessionId/result). Phiên AI chấm lỗi
//   (FAILED + failedStage EVALUATION): hiện câu trả lời, điểm sơ bộ và nút chấm lại; đang chấm: chờ và tự tải lại.
import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { interviewApi, type BaseEntity } from '../services/api/interviewApi';
import type { InterviewSession } from '../features/InterviewRoom/types';
import { RadarScoreChart } from '../features/InterviewResult/components/RadarScoreChart';
import { FeedbackList } from '../features/InterviewResult/components/FeedbackList';
import { LearningPathView } from '../features/InterviewResult/components/LearningPathView';
import { JdCoverageSummary } from '../features/InterviewResult/components/JdCoverageSummary';
import { SkillEvidenceSummary } from '../features/InterviewResult/components/SkillEvidenceSummary';
import { EvaluationFailedView } from '../features/InterviewResult/components/EvaluationFailedView';
import { PracticeTopics } from '../features/InterviewResult/components/PracticeTopics';
import { TopicProgressChart } from '../features/InterviewResult/components/TopicProgressChart';
import { translate, useT } from '../i18n/translate';
import { describeError, localizeThrownError } from '../i18n/errorMessages';
import { getLanguage } from '../i18n/languageStore';

// C1: trang ket qua hien duoc 3 trang thai: COMPLETED (ket qua that), FAILED do cham diem (diem so bo + cham lai),
// EVALUATING (dang cham, hoi lai server moi 3 giay). Trang thai khac -> ve phong phong van.
const isEvaluationFailure = (s: InterviewSession) => s.status === 'FAILED' && s.failedStage === 'EVALUATION';
const showsOnResultPage = (s: InterviewSession) =>
  s.status === 'COMPLETED' || s.status === 'EVALUATING' || isEvaluationFailure(s);
const POLL_MS = 3_000;

export const InterviewResultPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [roles, setRoles] = useState<BaseEntity[]>([]);
  const [levels, setLevels] = useState<BaseEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // F-13: dung ngon ngu giao dien chung (nut vi/en o day va tren thanh dieu huong la mot).
  const { t, tRich, lang: language, setLang: setLanguage } = useT();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  // Dang cham (lan dau hoac cham lai): hoi lai server toi khi COMPLETED hoac FAILED.
  useEffect(() => {
    if (!sessionId || session?.status !== 'EVALUATING') return;
    const timer = window.setInterval(async () => {
      try {
        const latest = await interviewApi.fetchInterviewSession(sessionId);
        if (latest.status !== 'EVALUATING') {
          setSession(latest);
          if (isEvaluationFailure(latest)) setRetryError(translate(getLanguage(), 'result.stillFailed'));
        }
      } catch {
        // Loi mang tam thoi: lan hoi sau se thu lai.
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [sessionId, session?.status]);

  const handleRetry = useCallback(async () => {
    if (!sessionId || !session) return;
    setRetrying(true);
    setRetryError(null);
    try {
      await interviewApi.retryEvaluation(sessionId, session.version);
      setSession({ ...session, status: 'EVALUATING' });
    } catch (err) {
      setRetryError(
        localizeThrownError(err, language) ?? translate(language, 'result.retryFailed')
      );
    } finally {
      setRetrying(false);
    }
  }, [sessionId, session, language]);

  useEffect(() => {
    const fetchResult = async () => {
      if (!sessionId) return;
      try {
        setIsLoading(true);
        const [data, fetchedRoles, fetchedLevels] = await Promise.all([
          interviewApi.fetchInterviewSession(sessionId),
          interviewApi.fetchRoles(),
          interviewApi.fetchLevels()
        ]);
        if (!showsOnResultPage(data)) {
          // Phien chua toi buoc cham diem (hoac loi luc sinh cau hoi): ve phong phong van.
          navigate(`/interview/${sessionId}`);
          return;
        }
        setSession(data);
        setRoles(fetchedRoles);
        setLevels(fetchedLevels);
      } catch (err) {
        setError(describeError(err, 'result.error.load'));
      } finally {
        setIsLoading(false);
      }
    };
    fetchResult();
  }, [sessionId, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin"></div>
        <p className="mt-4 text-fg-muted font-medium">{t('result.loading')}</p>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="bg-surface p-8 rounded-2xl shadow-sm text-center max-w-md w-full">
          <h2 className="text-xl font-bold text-red-600 mb-2">{t('result.error.title')}</h2>
          <p className="text-fg-muted mb-6">{error}</p>
          <Link to="/" className="px-6 py-2 bg-primary-600 text-white rounded-xl">{t('result.backHome')}</Link>
        </div>
      </div>
    );
  }

  if (session.status === 'EVALUATING') {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-4 text-center" role="status">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin"></div>
        <p className="mt-4 text-fg font-semibold">{t('result.evaluating')}</p>
        <p className="mt-1 text-sm text-fg-muted">{t('result.evaluatingHint')}</p>
      </div>
    );
  }

  if (isEvaluationFailure(session)) {
    return (
      <div className="min-h-screen bg-canvas py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-3xl font-black text-fg">{t('result.title')}</h1>
            <Link to="/history" className="px-4 py-2 border border-line rounded-xl font-bold text-fg-soft hover:bg-surface-2">
              {t('result.backHistory')}
            </Link>
          </div>
          <EvaluationFailedView
            session={session}
            language={language}
            retrying={retrying}
            retryError={retryError}
            onRetry={handleRetry}
          />
        </div>
      </div>
    );
  }

  // M2: phien ket thuc som -> chi hien cac cau da tra loi (cau dang hoi do khong duoc cham).
  const resultQuestions = session.endedEarly
    ? (session.questions || []).filter((q) => !!q.answeredAt)
    : session.questions || [];

  return (
    <div className="min-h-screen bg-canvas py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header Section */}
        <header className="bg-surface rounded-3xl p-8 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
          <div>
            <h1 className="text-3xl font-black text-fg mb-2">{t('result.title')}</h1>
            <p className="text-fg-muted">
              {tRich('result.position', { name: <span className="font-semibold text-fg-soft">{roles.find(r => r._id === session.setupData.jobPosition)?.name || t('common.unknown')}</span> })} -{' '}
              {tRich('result.level', { name: <span className="font-semibold text-fg-soft">{levels.find(l => l._id === session.setupData.level)?.name || t('common.unknown')}</span> })}
            </p>
          </div>
          
          <div className="flex flex-col items-center">
            <span className="text-sm font-bold text-fg-subtle uppercase tracking-wider mb-1">{t('result.overallScore')}</span>
            <div className="flex items-end gap-1">
              <span className="text-5xl font-black text-primary-600">{session.overallScore ?? 'N/A'}</span>
              <span className="text-xl font-bold text-fg-subtle mb-1">/10</span>
            </div>
          </div>
          
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center bg-surface-3 rounded-lg p-1">
              <button 
                onClick={() => setLanguage('vi')}
                className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${language === 'vi' ? 'bg-surface text-primary-600 shadow-sm' : 'text-fg-muted hover:text-fg-soft'}`}
              >
                {t('common.languageName.vi')}
              </button>
              <button 
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${language === 'en' ? 'bg-surface text-primary-600 shadow-sm' : 'text-fg-muted hover:text-fg-soft'}`}
              >
                {t('common.languageName.en')}
              </button>
            </div>
            
            <Link to="/" className="px-6 py-3 border border-accent-300/70 text-accent-700 hover:bg-accent-300/10 font-bold rounded-xl transition-all shadow-lg hover:-translate-y-0.5">
              {t('result.backHomeLong')}
            </Link>
          </div>
        </header>

        {session.endedEarly && (
          <div data-testid="ended-early-note" className="bg-amber-500/15 border border-amber-400/40 rounded-2xl px-5 py-3 text-sm text-amber-800">
            {t('result.endedEarly', { count: resultQuestions.filter((q) => q.kind !== 'CLOSING').length })}
          </div>
        )}

        {/* Radar Chart & Learning Path Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-surface rounded-3xl p-6 shadow-sm border border-line flex flex-col">
            <h3 className="text-xl font-bold text-fg mb-4 text-center">{t('result.radarTitle')}</h3>
            <div className="flex-1 flex items-center justify-center">
              <RadarScoreChart dimensions={session.dimensions || []} language={language} />
            </div>
          </div>
          <div className="flex flex-col">
            <LearningPathView learningPath={session.learningPath} language={language} />
          </div>
        </div>

        {session.setupData.fitAssessmentId && (
          <JdCoverageSummary
            questions={resultQuestions}
            language={language}
            jobTitle={session.setupData.targetJobTitle}
          />
        )}

        {/* F-03: doi chieu CV voi cau tra loi (server chi tra khi phien co CV) */}
        <SkillEvidenceSummary evidence={session.skillEvidence} language={language} />

        {/* 4.4: phien luyen chu de -> so diem chu de trong tam voi cac lan truoc */}
        {sessionId && session.setupData.focusSkillIds?.length ? (
          <TopicProgressChart sessionId={sessionId} language={language} />
        ) : null}

        {/* 4.4: luyen lai chu de yeu (phien moi tap trung vao ky nang da chon) */}
        {sessionId && <PracticeTopics sessionId={sessionId} language={language} />}

        {/* Detailed Feedback Section */}
        <div>
          <h3 className="text-2xl font-bold text-fg mb-6">{t('result.feedbackTitle')}</h3>
          <FeedbackList questions={resultQuestions} language={language} />
        </div>

      </div>
    </div>
  );
};
