// Tác dụng: Màn hình chờ trong lúc hệ thống chuẩn bị câu hỏi.
import React, { useState, useEffect } from 'react';
import { useT, type MessageKey } from '../../../i18n/translate';

interface InterviewLoadingScreenProps {
  isEvaluating?: boolean;
}

const PREPARATION_MESSAGES: MessageKey[] = [
  'room.wait.prepare1',
  'room.wait.prepare2',
  'room.wait.prepare3',
  'room.wait.prepare4',
  'room.wait.prepare5',
  'room.wait.prepare6'
];

const EVALUATION_MESSAGES: MessageKey[] = [
  'room.wait.evaluate1',
  'room.wait.evaluate2',
  'room.wait.evaluate3',
  'room.wait.evaluate4',
  'room.wait.evaluate5',
  'room.wait.evaluate6'
];

export const InterviewLoadingScreen: React.FC<InterviewLoadingScreenProps> = ({ isEvaluating }) => {
  const { t } = useT();
  const [messageIndex, setMessageIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const messages = isEvaluating ? EVALUATION_MESSAGES : PREPARATION_MESSAGES;
  const loadingTitle = isEvaluating ? t('room.wait.evaluatingTitle') : t('room.wait.preparingTitle');

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);

    const messageTimer = setInterval(() => {
      setMessageIndex(prev => (prev + 1) % messages.length);
    }, 4000);

    return () => {
      clearInterval(timer);
      clearInterval(messageTimer);
    };
  }, [messages.length]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-500">
      <div className="relative mb-8">
        <div className="absolute inset-0 bg-primary-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
        <div className="w-20 h-20 bg-surface rounded-2xl flex items-center justify-center border border-line shadow-2xl relative z-10">
          <svg className="w-10 h-10 text-primary-600 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      </div>
      
      <h2 className="text-2xl font-bold text-fg mb-3">{loadingTitle}</h2>
      
      <div className="h-12 mb-6">
        <p className="text-primary-600 max-w-md mx-auto text-lg leading-relaxed animate-pulse">
          {t(messages[messageIndex])}
        </p>
      </div>

      <div className="bg-surface/60 rounded-full px-4 py-1.5 border border-line">
        <p className="text-sm font-mono text-fg-subtle">
          {t('room.wait.elapsed', { time: `${Math.floor(elapsedSeconds / 60).toString().padStart(2, '0')}:${(elapsedSeconds % 60).toString().padStart(2, '0')}` })}
        </p>
      </div>
    </div>
  );
};
