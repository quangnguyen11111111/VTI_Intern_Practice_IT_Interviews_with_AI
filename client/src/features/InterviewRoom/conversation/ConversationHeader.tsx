// Tác dụng: phần đầu phòng phỏng vấn hội thoại: tiến độ (chủ đề x/5, số câu nối tiếp), đồng hồ lượt, nút đổi ngôn ngữ
//   vi/en; các nút điều khiển khác (chuyển sang gọi, loa, giọng đọc, bỏ phiên) do phòng truyền vào qua `children`.
import React from 'react';
import { TURN_WARNING_SECONDS } from '../constants';
import { formatSeconds, type Lang } from './conversation-utils';

interface ConversationHeaderProps {
  lang: Lang;
  progressLabel: string;
  followUpsUsed: number;
  remaining: number;
  onChangeLang: (value: Lang) => void;
  // Cac nut dieu khien dat truoc nut doi ngon ngu.
  children?: React.ReactNode;
}

export const ConversationHeader: React.FC<ConversationHeaderProps> = ({
  lang,
  progressLabel,
  followUpsUsed,
  remaining,
  onChangeLang,
  children,
}) => (
  <header className="bg-surface rounded-3xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
    <div>
      <p className="text-xs font-bold text-fg-subtle uppercase tracking-wider">
        {lang === 'vi' ? 'Phỏng vấn trực tiếp' : 'Live interview'}
      </p>
      <p data-testid="conversation-progress" className="text-lg font-bold text-fg">
        {progressLabel}
      </p>
      {followUpsUsed > 0 && (
        <p className="text-xs text-fg-muted">
          {lang === 'vi' ? `Đã hỏi nối tiếp ${followUpsUsed} lần` : `${followUpsUsed} follow-up question(s)`}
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
    <div className="flex items-center gap-2">
      {children}
      <div className="bg-surface-3 p-1 rounded-lg inline-flex">
        {(['vi', 'en'] as const).map((value) => (
          <button
            key={value}
            onClick={() => onChangeLang(value)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold ${lang === value ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted'}`}
          >
            {value.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  </header>
);
