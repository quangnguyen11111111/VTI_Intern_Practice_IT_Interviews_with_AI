// Tác dụng: Hook lưu tuỳ chọn giọng nói (bật/tắt đọc câu hỏi, đồng ý dùng mic) vào localStorage.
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
}

const STORAGE_KEY = 'interviewVoice:v1';
const DEFAULTS: VoicePrefs = { speakerOn: true, rate: 1, allowOnlineVoice: false };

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
