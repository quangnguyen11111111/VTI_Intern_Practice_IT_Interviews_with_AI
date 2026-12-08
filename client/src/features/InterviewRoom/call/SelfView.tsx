// Tác dụng: Ô camera của ứng viên trong phòng gọi (CALL-1 C4): chỉ hiển thị trên máy người dùng (getUserMedia chỉ lấy
//   hình, không lấy tiếng), KHÔNG ghi, KHÔNG gửi đi. Tắt camera thì dừng hẳn thiết bị (đèn camera tắt).
import React, { useEffect, useRef, useState } from 'react';
import { translate } from '../../../i18n/translate';

interface SelfViewProps {
  on: boolean;
  lang: 'vi' | 'en';
  className?: string;
}

export const SelfView: React.FC<SelfViewProps> = ({ on, lang, className = '' }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failed, setFailed] = useState(false);
  const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  const unsupported = !media?.getUserMedia;

  useEffect(() => {
    if (!on || !media?.getUserMedia) return;
    const video = videoRef.current;
    let cancelled = false;
    let stream: MediaStream | null = null;
    media
      .getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 } }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (video) video.srcObject = s;
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
      // Tắt rồi bật lại camera thì thử lại từ đầu
      setFailed(false);
    };
  }, [on, media]);

  return (
    <div data-testid="self-view" className={`relative bg-neutral-800 overflow-hidden ${className}`}>
      {on && !failed && !unsupported ? (
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover -scale-x-100" />
      ) : (
        <div className="w-full h-full flex items-center justify-center p-2 text-center text-xs text-neutral-300">
          {on && (failed || unsupported) ? translate(lang, 'room.call.cameraDenied') : translate(lang, 'room.call.cameraOffLabel')}
        </div>
      )}
      <span className="absolute left-2 bottom-1.5 text-[11px] font-semibold text-white drop-shadow">
        {translate(lang, 'room.call.you')}
      </span>
    </div>
  );
};
