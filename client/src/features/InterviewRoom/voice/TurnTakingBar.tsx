// Tác dụng: Thanh trạng thái thay phiên nói ở ô trả lời của phòng gọi (CALL-1 C5): đang nghe / bạn đang nói / đang chuyển
//   chữ / đếm ngược tự gửi (nút "Gửi ngay", "Sửa trước khi gửi"), công tắc mic tự động và cách gửi.
import React from 'react';
import { translate } from '../../../i18n/translate';
import type { SubmitMode, TurnPhase } from './useTurnTaking';

interface TurnTakingBarProps {
  lang: 'vi' | 'en';
  autoActive: boolean;
  phase: TurnPhase;
  countdownLeft: number | null;
  countdownTotal: number;
  /** Đang đọc bằng giọng trình duyệt: không ngắt lời được, nhắc chờ đọc xong. */
  waitInterviewer: boolean;
  submitMode: SubmitMode;
  onToggleAuto: () => void;
  onSubmitMode: (mode: SubmitMode) => void;
  onSendNow: () => void;
  onEdit: () => void;
}

export const TurnTakingBar: React.FC<TurnTakingBarProps> = ({
  lang,
  autoActive,
  phase,
  countdownLeft,
  countdownTotal,
  waitInterviewer,
  submitMode,
  onToggleAuto,
  onSubmitMode,
  onSendNow,
  onEdit,
}) => {
  const status =
    phase === 'loading'
      ? translate(lang, 'room.turn.loading')
      : phase === 'hearing'
        ? translate(lang, 'room.turn.hearing')
        : phase === 'transcribing'
          ? translate(lang, 'room.turn.transcribing')
          : phase === 'listening'
            ? waitInterviewer
              ? translate(lang, 'room.turn.waitInterviewer')
              : translate(lang, 'room.turn.listening')
            : null;

  return (
    <div data-testid="turn-taking" className="flex flex-col gap-2">
      {phase === 'countdown' && countdownLeft !== null ? (
        <div data-testid="turn-countdown" className="rounded-xl bg-primary-500/10 px-3 py-2 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[12rem]">
            <p className="text-sm font-semibold text-primary-800">
              {translate(lang, 'room.turn.countdown', { seconds: Math.ceil(countdownLeft / 1000) })}
            </p>
            <div className="mt-1 h-1.5 rounded-full bg-primary-500/20 overflow-hidden">
              <div
                className="h-full bg-primary-600 transition-[width] duration-100 ease-linear"
                style={{ width: `${Math.max(0, Math.min(100, (countdownLeft / countdownTotal) * 100))}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            data-testid="turn-send-now"
            onClick={onSendNow}
            className="px-3 py-1.5 rounded-lg text-sm font-bold text-white bg-primary-600 hover:bg-primary-700"
          >
            {translate(lang, 'room.turn.sendNow')}
          </button>
          <button
            type="button"
            data-testid="turn-edit"
            onClick={onEdit}
            className="px-3 py-1.5 rounded-lg text-sm font-semibold text-fg-muted bg-surface-3 hover:bg-surface-4"
          >
            {translate(lang, 'room.turn.edit')}
          </button>
        </div>
      ) : (
        status && (
          <p
            data-testid="turn-status"
            className={`text-sm flex items-center gap-2 ${phase === 'hearing' ? 'text-primary-700 font-semibold' : 'text-fg-muted'}`}
          >
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${
                phase === 'hearing' ? 'bg-red-500 animate-pulse' : phase === 'transcribing' ? 'bg-amber-500' : 'bg-primary-500'
              }`}
            />
            {status}
          </p>
        )
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          data-testid="auto-listen-toggle"
          aria-pressed={autoActive}
          onClick={onToggleAuto}
          className={`px-2.5 py-1 rounded-full font-semibold ${
            autoActive ? 'bg-primary-500/15 text-primary-800' : 'bg-surface-3 text-fg-muted'
          }`}
        >
          {translate(lang, autoActive ? 'room.turn.autoOn' : 'room.turn.autoOff')}
        </button>
        {autoActive && (
          <div className="bg-surface-3 p-0.5 rounded-full inline-flex" role="group">
            {(['auto', 'review'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={`submit-mode-${mode}`}
                aria-pressed={submitMode === mode}
                onClick={() => onSubmitMode(mode)}
                className={`px-2.5 py-1 rounded-full font-semibold ${
                  submitMode === mode ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted'
                }`}
              >
                {translate(lang, mode === 'auto' ? 'room.turn.modeAuto' : 'room.turn.modeReview')}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
