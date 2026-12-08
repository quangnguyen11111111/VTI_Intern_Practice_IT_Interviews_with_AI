// Tác dụng: Màn hình chờ trước khi vào phòng gọi (CALL-1 C4): xem trước camera, kiểm tra người phỏng vấn ảo có sẵn sàng
//   không, chọn "Vào phòng gọi" hoặc "Phỏng vấn dạng chat". Cú bấm vào phòng cũng để trình duyệt cho phép phát tiếng.
import React, { useEffect, useState } from 'react';
import { translate } from '../../../i18n/translate';
import { SelfView } from './SelfView';
import { INTERVIEWER_STILL } from './CallStage';

interface CallPreJoinProps {
  lang: 'vi' | 'en';
  jobTitle?: string;
  cameraOn: boolean;
  onToggleCamera: () => void;
  // true = máy video sẵn sàng; false = sẽ dùng ảnh tĩnh + giọng trình duyệt
  checkAvailable: () => Promise<boolean>;
  onJoinCall: () => void;
  onChooseChat: () => void;
}

export const CallPreJoin: React.FC<CallPreJoinProps> = ({
  lang,
  jobTitle,
  cameraOn,
  onToggleCamera,
  checkAvailable,
  onJoinCall,
  onChooseChat,
}) => {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void checkAvailable().then((ok) => {
      if (!cancelled) setAvailable(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [checkAvailable]);

  return (
    <div data-testid="call-prejoin" className="min-h-screen bg-canvas p-4 sm:p-6 flex items-center justify-center">
      <div className="max-w-5xl w-full grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-center">
        <div className="flex flex-col gap-3">
          <div className="relative aspect-video rounded-3xl overflow-hidden bg-neutral-900">
            <SelfView on={cameraOn} lang={lang} className="w-full h-full" />
          </div>
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="prejoin-toggle-camera"
              onClick={onToggleCamera}
              className={`px-4 py-2 rounded-full text-sm font-semibold ${
                cameraOn ? 'bg-surface-3 text-fg hover:bg-surface-4' : 'bg-red-600 text-white hover:bg-red-700'
              }`}
            >
              {cameraOn ? translate(lang, 'room.call.cameraOff') : translate(lang, 'room.call.cameraOn')}
            </button>
          </div>
          <p className="text-center text-xs text-fg-subtle">{translate(lang, 'room.call.cameraNote')}</p>
        </div>

        <div className="bg-surface rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <img src={INTERVIEWER_STILL} alt={translate(lang, 'room.call.stillAlt')} className="w-14 h-14 rounded-full object-cover" />
            <div>
              <p className="font-bold text-fg">{translate(lang, 'room.call.interviewerName')}</p>
              <p className="text-xs text-fg-subtle">{translate(lang, 'room.call.aiBadge')}</p>
            </div>
          </div>
          <div>
            <h1 className="text-2xl font-black text-fg">{translate(lang, 'room.call.prejoinTitle')}</h1>
            <p className="text-sm text-fg-muted mt-1">
              {jobTitle ? `${jobTitle} · ` : ''}
              {translate(lang, 'room.call.prejoinSubtitle')}
            </p>
          </div>
          <p
            data-testid="prejoin-status"
            className={`text-sm rounded-xl px-3 py-2 ${
              available === false ? 'bg-amber-500/15 text-amber-800' : 'bg-primary-500/10 text-primary-800'
            }`}
          >
            {available === null
              ? translate(lang, 'room.call.checking')
              : available
                ? translate(lang, 'room.call.ready')
                : translate(lang, 'room.call.offline')}
          </p>
          <button
            type="button"
            data-testid="join-call"
            onClick={onJoinCall}
            disabled={available === null}
            className="w-full px-5 py-3 rounded-xl font-bold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
          >
            {translate(lang, 'room.call.join')}
          </button>
          <button
            type="button"
            data-testid="choose-chat"
            onClick={onChooseChat}
            className="w-full px-5 py-2.5 rounded-xl font-semibold text-fg-muted bg-surface-3 hover:bg-surface-4"
          >
            {translate(lang, 'room.call.chatInstead')}
          </button>
        </div>
      </div>
    </div>
  );
};
