// Tác dụng: Khung gọi video kiểu Google Meet (CALL-1 C4): ô người phỏng vấn (video WebRTC, hoặc ảnh tĩnh khi dự phòng),
//   ô camera của ứng viên, phụ đề câu đang hỏi, thanh điều khiển (camera, phụ đề, nghe lại, chuyển sang chat).
import React, { useEffect, useRef } from 'react';
import { translate } from '../../../i18n/translate';
import type { AvatarCallPhase } from './useAvatarCall';
import { SelfView } from './SelfView';

// Ảnh người phỏng vấn hư cấu do AI tạo (scripts/avatar-server/avatars/interviewer_lead_m.png, bản nén cho web)
export const INTERVIEWER_STILL = '/avatars/interviewer-lead.jpg';

interface CallStageProps {
  lang: 'vi' | 'en';
  phase: AvatarCallPhase;
  stream: MediaStream | null;
  speaking: boolean;
  // CALL-1 C5: VAD nghe thấy ứng viên đang nói (tô sáng ô camera của mình)
  candidateSpeaking?: boolean;
  caption: string | null;
  captionsOn: boolean;
  cameraOn: boolean;
  onToggleCaptions: () => void;
  onToggleCamera: () => void;
  onReplay?: () => void;
  onSwitchToChat: () => void;
}

const ControlButton: React.FC<{ label: string; active?: boolean; onClick: () => void; testId: string }> = ({
  label,
  active = true,
  onClick,
  testId,
}) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    className={`px-4 py-2 rounded-full text-sm font-semibold ${
      active ? 'bg-neutral-700 text-white hover:bg-neutral-600' : 'bg-red-600 text-white hover:bg-red-700'
    }`}
  >
    {label}
  </button>
);

export const CallStage: React.FC<CallStageProps> = ({
  lang,
  phase,
  stream,
  speaking,
  candidateSpeaking = false,
  caption,
  captionsOn,
  cameraOn,
  onToggleCaptions,
  onToggleCamera,
  onReplay,
  onSwitchToChat,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const live = phase === 'live' && !!stream;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = live ? stream : null;
    // Cú bấm "Vào phòng gọi" là thao tác của người dùng nên trình duyệt cho phát tiếng
    if (live) void el.play?.()?.catch?.(() => undefined);
  }, [live, stream]);

  return (
    <section data-testid="call-stage" className="bg-neutral-900 rounded-3xl p-3 flex flex-col gap-3">
      <div
        className={`relative aspect-video rounded-2xl overflow-hidden bg-neutral-800 transition-shadow ${
          speaking ? 'ring-4 ring-primary-400' : 'ring-0'
        }`}
      >
        {live ? (
          <video ref={videoRef} data-testid="interviewer-video" autoPlay playsInline className="w-full h-full object-cover" />
        ) : (
          <img
            data-testid="interviewer-still"
            src={INTERVIEWER_STILL}
            alt={translate(lang, 'room.call.stillAlt')}
            className="w-full h-full object-cover"
          />
        )}

        {phase !== 'live' && (
          <span
            data-testid="call-status"
            className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/60 text-xs font-semibold text-white"
          >
            {phase === 'connecting' ? translate(lang, 'room.call.connecting') : translate(lang, 'room.call.fallback')}
          </span>
        )}

        <div className="absolute left-3 bottom-3 flex flex-col gap-0.5">
          <span className="text-sm font-bold text-white drop-shadow">
            {translate(lang, 'room.call.interviewerName')}
            {speaking && (
              <span data-testid="interviewer-speaking" className="ml-2 text-xs font-semibold text-primary-300">
                {translate(lang, 'room.call.speaking')}
              </span>
            )}
          </span>
          <span className="text-[11px] text-neutral-200 drop-shadow">{translate(lang, 'room.call.aiBadge')}</span>
        </div>

        {captionsOn && caption && (
          <p
            data-testid="call-caption"
            className="absolute left-1/2 -translate-x-1/2 bottom-14 w-[86%] text-center text-sm sm:text-base leading-snug text-white bg-black/65 rounded-xl px-4 py-2 line-clamp-3"
          >
            {caption}
          </p>
        )}

        {/* Khung định vị riêng: SelfView tự có `relative`, đặt `absolute` thẳng vào nó thì bị đè; góc phải TRÊN để không che phụ đề (thử thật 08/12) */}
        <div
          data-testid="self-tile"
          data-speaking={candidateSpeaking ? 'true' : undefined}
          className={`absolute right-3 top-3 w-1/4 aspect-video rounded-xl overflow-hidden shadow-lg ${
            candidateSpeaking ? 'ring-4 ring-primary-400' : 'border border-white/20'
          }`}
        >
          <SelfView on={cameraOn} lang={lang} className="w-full h-full" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <ControlButton
          testId="toggle-camera"
          active={cameraOn}
          onClick={onToggleCamera}
          label={cameraOn ? translate(lang, 'room.call.cameraOff') : translate(lang, 'room.call.cameraOn')}
        />
        <ControlButton
          testId="toggle-captions"
          onClick={onToggleCaptions}
          label={captionsOn ? translate(lang, 'room.call.captionsOff') : translate(lang, 'room.call.captionsOn')}
        />
        {onReplay && <ControlButton testId="call-replay" onClick={onReplay} label={translate(lang, 'room.call.replay')} />}
        <ControlButton testId="switch-to-chat" onClick={onSwitchToChat} label={translate(lang, 'room.call.switchToChat')} />
      </div>
      <p className="text-center text-[11px] text-neutral-400">{translate(lang, 'room.call.cameraNote')}</p>
    </section>
  );
};
