// Tác dụng: Hook lưu tuỳ chọn giọng nói (bật/tắt đọc câu hỏi, đồng ý dùng mic, mic tự động + cách gửi ở phòng gọi)
//   vào localStorage.
import { useCallback, useState } from 'react';

// P4-21: lua chon giong noi cua nguoi dung, chi luu o trinh duyet nay.
export interface VoicePrefs {
  speakerOn: boolean;
  rate: number;
  // Cho phep giong online (Microsoft Natural / Google): chu cua cau hoi duoc gui toi may chu cua ho.
  allowOnlineVoice: boolean;
  voiceURI?: { vi?: string; en?: string };
  // Thoi diem dong y gui ghi am len may chu de chuyen thanh chu.
  consentAt?: string;
  // CALL-1 C5 (phong goi): tu nghe khi ung vien noi (VAD); cach gui: tu gui sau dem nguoc / xem lai chu.
  autoListen: boolean;
  submitMode: 'auto' | 'review';
}

const STORAGE_KEY = 'interviewVoice:v1';
const DEFAULTS: VoicePrefs = { speakerOn: true, rate: 1, allowOnlineVoice: false, autoListen: true, submitMode: 'auto' };

export function readVoicePrefs(): VoicePrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<VoicePrefs>;
    return {
      ...DEFAULTS,
      ...parsed,
      speakerOn: typeof parsed.speakerOn === 'boolean' ? parsed.speakerOn : DEFAULTS.speakerOn,
      rate: typeof parsed.rate === 'number' && parsed.rate >= 0.5 && parsed.rate <= 2 ? parsed.rate : DEFAULTS.rate,
      allowOnlineVoice: parsed.allowOnlineVoice === true,
      autoListen: typeof parsed.autoListen === 'boolean' ? parsed.autoListen : DEFAULTS.autoListen,
      submitMode: parsed.submitMode === 'review' ? 'review' : 'auto',
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function writeVoicePrefs(prefs: VoicePrefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Trinh duyet chan luu tru: van dung duoc trong phien nay.
  }
}

export function useVoicePrefs() {
  const [prefs, setPrefs] = useState<VoicePrefs>(readVoicePrefs);
  const update = useCallback((patch: Partial<VoicePrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      writeVoicePrefs(next);
      return next;
    });
  }, []);
  return { prefs, update };
}
