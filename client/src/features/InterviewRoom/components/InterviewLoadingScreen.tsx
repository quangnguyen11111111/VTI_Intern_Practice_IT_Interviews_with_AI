// Tác dụng: Màn hình chờ trong lúc hệ thống chuẩn bị câu hỏi.
import React, { useState, useEffect } from 'react';

interface InterviewLoadingScreenProps {
  isEvaluating?: boolean;
}

const PREPARATION_MESSAGES = [
  'Đang khởi tạo máy chủ AI...',
  'Đang phân tích thông tin hồ sơ của bạn...',
  'Đang nghiên cứu Job Description (JD)...',
  'Đang soạn bộ câu hỏi phù hợp với năng lực...',
  'Đang kiểm tra độ khó và phân loại câu hỏi...',
  'Sắp hoàn tất, vui lòng đợi thêm chút nữa...'
];

const EVALUATION_MESSAGES = [
  'Đang khởi tạo bộ chấm điểm AI...',
  'Đang đọc và phân tích các câu trả lời của bạn...',
  'Đang đối chiếu với đáp án chuẩn...',
  'Đang chấm điểm từng tiêu chí...',
  'Đang tổng hợp nhận xét và đề xuất cải thiện...',
  'Sắp có kết quả, vui lòng đợi thêm chút nữa...'
];

export const InterviewLoadingScreen: React.FC<InterviewLoadingScreenProps> = ({ isEvaluating }) => {
  const [messageIndex, setMessageIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const messages = isEvaluating ? EVALUATION_MESSAGES : PREPARATION_MESSAGES;
  const loadingTitle = isEvaluating ? 'Hệ thống AI đang chấm điểm...' : 'Hệ thống AI đang chuẩn bị...';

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
          {messages[messageIndex]}
        </p>
      </div>

      <div className="bg-surface/60 rounded-full px-4 py-1.5 border border-line">
        <p className="text-sm font-mono text-fg-subtle">
          Thời gian chờ: {Math.floor(elapsedSeconds / 60).toString().padStart(2, '0')}:{(elapsedSeconds % 60).toString().padStart(2, '0')}
        </p>
      </div>
    </div>
  );
};
