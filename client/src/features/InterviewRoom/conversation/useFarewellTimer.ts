// Tác dụng: CLOSE-1: hẹn giờ kết thúc nhịp chào kết: người phỏng vấn đọc xong lời chào → chờ 1,5 s; không có giọng đọc →
//   chờ thời gian đọc ước tính; rồi gọi `finish` (phòng báo phiên EVALUATING lên trang cha).
import { useEffect, useRef } from 'react';
import { farewellReadMs, type Lang } from './conversation-utils';

export function useFarewellTimer(
  farewell: { reply: { vi: string; en: string } } | null,
  interviewerSpeaking: boolean,
  lang: Lang,
  finish: () => void
) {
  // Phong render lai moi giay (dong ho) va finish doi theo -> goi qua ref, khong thi hen gio bi dat lai lien tuc.
  const farewellSpokeRef = useRef(false);
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => {
    if (!farewell) {
      farewellSpokeRef.current = false;
      return;
    }
    if (interviewerSpeaking) {
      farewellSpokeRef.current = true;
      return;
    }
    const timer = window.setTimeout(
      () => finishRef.current(),
      farewellSpokeRef.current ? 1500 : farewellReadMs(farewell.reply[lang])
    );
    return () => window.clearTimeout(timer);
  }, [farewell, interviewerSpeaking, lang]);
}
