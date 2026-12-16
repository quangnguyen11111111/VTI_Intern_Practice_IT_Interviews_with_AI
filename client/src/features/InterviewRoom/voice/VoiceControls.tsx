// Tác dụng: Nút micro, hộp thoại xin đồng ý dùng micro và các tuỳ chọn giọng nói.
import React from 'react';
import { MAX_RECORDING_MS, RECORDING_WARNING_MS, VOICE_RATES } from './voiceSupport';
import type { VoicePhase } from './useVoiceAnswer';

type Lang = 'vi' | 'en';

const clock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

// Nut mic trong o tra loi: idle -> dang ghi (dem gio, nut Dung) -> dang chuyen chu.
export const MicButton: React.FC<{
  phase: VoicePhase;
  elapsedMs: number;
  lang: Lang;
  disabled: boolean;
  onStart: () => void;
  onStop: () => void;
}> = ({ phase, elapsedMs, lang, disabled, onStart, onStop }) => {
  if (phase === 'recording') {
    const nearLimit = MAX_RECORDING_MS - elapsedMs <= RECORDING_WARNING_MS;
    return (
      <button
        type="button"
        data-testid="mic-stop"
        onClick={onStop}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-white bg-red-600 hover:bg-red-700"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" aria-hidden />
        {lang === 'vi' ? 'Dừng' : 'Stop'} · <span className="font-mono">{clock(elapsedMs)}</span>
        {nearLimit && <span className="text-xs">{lang === 'vi' ? '(sắp hết 3 phút)' : '(3-minute limit)'}</span>}
      </button>
    );
  }
  if (phase === 'transcribing' || phase === 'requesting') {
    return (
      <span data-testid="voice-status" role="status" className="inline-flex items-center gap-2 px-3 py-2.5 text-sm text-fg-muted">
        <span className="w-4 h-4 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" aria-hidden />
        {phase === 'requesting'
          ? lang === 'vi'
            ? 'Đang bật micro…'
            : 'Starting microphone…'
          : lang === 'vi'
            ? 'Đang chuyển thành chữ…'
            : 'Transcribing…'}
      </span>
    );
  }
  return (
    <button
      type="button"
      data-testid="mic-button"
      onClick={onStart}
      disabled={disabled}
      aria-label={lang === 'vi' ? 'Nói câu trả lời' : 'Speak your answer'}
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-primary-700 bg-primary-500/15 hover:bg-primary-500/25 disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
      {lang === 'vi' ? 'Nói câu trả lời' : 'Speak'}
    </button>
  );
};

// Hop thoai dong y truoc lan bat mic dau tien.
export const VoiceConsentDialog: React.FC<{ lang: Lang; onAccept: () => void; onCancel: () => void }> = ({ lang, onAccept, onCancel }) => (
  <div data-testid="voice-consent" role="dialog" aria-modal="true" className="bg-surface-2 border border-line rounded-2xl p-4 text-sm text-fg-soft flex flex-col gap-3">
    <p className="font-semibold text-fg">{lang === 'vi' ? 'Trả lời bằng giọng nói' : 'Answer by voice'}</p>
    <ul className="list-disc pl-5 space-y-1">
      {lang === 'vi' ? (
        <>
          <li>Bản ghi âm được gửi lên máy chủ để chuyển thành chữ, sau đó bị xoá ngay, không lưu lại.</li>
          <li>Việc chuyển chữ có thể đi qua nhà cung cấp AI (Google Gemini).</li>
          <li>Bạn luôn xem và sửa được chữ trước khi gửi câu trả lời.</li>
        </>
      ) : (
        <>
          <li>Your recording is sent to our server to be transcribed, then deleted right away. It is never stored.</li>
          <li>Transcription may go through an AI provider (Google Gemini).</li>
          <li>You can always review and edit the text before sending.</li>
        </>
      )}
    </ul>
    {/* PRIVACY-1: dan toi chinh sach, mo tab moi de khong roi phong phong van. */}
    <a href="/privacy" target="_blank" rel="noopener" className="text-xs font-semibold text-primary-600 hover:underline">
      {lang === 'vi' ? 'Chính sách quyền riêng tư' : 'Privacy policy'}
    </a>
    <div className="flex gap-2 justify-end">
      <button type="button" onClick={onCancel} className="px-4 py-2 rounded-xl font-semibold text-fg-muted bg-surface-3 hover:bg-surface-4">
        {lang === 'vi' ? 'Để sau' : 'Not now'}
      </button>
      <button
        type="button"
        data-testid="voice-consent-accept"
        onClick={onAccept}
        className="px-4 py-2 rounded-xl font-bold text-white bg-primary-600 hover:bg-primary-700"
      >
        {lang === 'vi' ? 'Đồng ý và bật micro' : 'Agree and start'}
      </button>
    </div>
  </div>
);

export interface VoiceOption {
  voiceURI: string;
  name: string;
  online: boolean;
}

// Cai dat giong doc: toc do (chung) + giong (rieng tung ngon ngu).
export const VoiceSettings: React.FC<{
  lang: Lang;
  rate: number;
  voices: VoiceOption[];
  currentVoiceURI: string | null;
  onRateChange: (rate: number) => void;
  onVoiceChange: (voiceURI: string) => void;
}> = ({ lang, rate, voices, currentVoiceURI, onRateChange, onVoiceChange }) => {
  const [open, setOpen] = React.useState(false);
  const current = voices.find((v) => v.voiceURI === currentVoiceURI);
  return (
    <div className="relative">
      <button
        type="button"
        data-testid="voice-settings"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title={lang === 'vi' ? 'Cài đặt giọng đọc' : 'Voice settings'}
        className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-surface-3 text-fg-muted hover:text-fg"
      >
        {rate !== 1 ? `${rate}×` : '1×'} ▾
      </button>
      {open && (
        <div
          data-testid="voice-settings-panel"
          className="absolute right-0 mt-2 z-20 w-72 max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-2xl shadow-lg p-4 flex flex-col gap-3 text-sm"
        >
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider">{lang === 'vi' ? 'Tốc độ đọc' : 'Speed'}</span>
            <select
              data-testid="voice-rate"
              value={String(rate)}
              onChange={(e) => onRateChange(Number(e.target.value))}
              className="bg-surface-2 border border-line rounded-xl px-3 py-2"
            >
              {VOICE_RATES.map((r) => (
                <option key={r} value={String(r)}>
                  {r === 1 ? (lang === 'vi' ? '1× (bình thường)' : '1× (normal)') : `${r}×`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-fg-subtle uppercase tracking-wider">
              {lang === 'vi' ? 'Giọng đọc tiếng Việt' : 'English voice'}
            </span>
            <select
              data-testid="voice-select"
              value={currentVoiceURI ?? ''}
              onChange={(e) => onVoiceChange(e.target.value)}
              className="bg-surface-2 border border-line rounded-xl px-3 py-2"
            >
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                  {v.online ? (lang === 'vi' ? ' (online)' : ' (online)') : ''}
                </option>
              ))}
            </select>
          </label>
          {current?.online && (
            <p data-testid="voice-online-note" className="text-xs text-fg-muted">
              {lang === 'vi'
                ? 'Giọng online nghe tự nhiên hơn, nhưng chữ của câu hỏi sẽ được trình duyệt gửi tới máy chủ của nhà cung cấp giọng (Microsoft/Google).'
                : 'Online voices sound more natural, but the browser sends the question text to the voice provider (Microsoft/Google).'}
            </p>
          )}
          <p className="text-xs text-fg-subtle">
            {lang === 'vi' ? 'Bấm "Nghe lại" ở câu hỏi để nghe thử.' : 'Press "Replay" on the question to preview.'}
          </p>
        </div>
      )}
    </div>
  );
};

// Nut bat/tat tu doc cau hoi.
export const SpeakerToggle: React.FC<{ on: boolean; lang: Lang; onToggle: () => void }> = ({ on, lang, onToggle }) => (
  <button
    type="button"
    data-testid="speaker-toggle"
    aria-pressed={on}
    onClick={onToggle}
    title={on ? (lang === 'vi' ? 'Tắt đọc câu hỏi' : 'Mute interviewer') : lang === 'vi' ? 'Bật đọc câu hỏi' : 'Read questions aloud'}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${on ? 'bg-primary-500/15 text-primary-700' : 'bg-surface-3 text-fg-muted'}`}
  >
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9H4z" />
      {on ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
    {on ? (lang === 'vi' ? 'Đang đọc' : 'Voice on') : lang === 'vi' ? 'Tắt tiếng' : 'Muted'}
  </button>
);
