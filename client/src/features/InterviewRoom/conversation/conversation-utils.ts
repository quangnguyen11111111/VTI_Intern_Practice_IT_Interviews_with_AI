// Tác dụng: hàm và hằng số nhỏ dùng chung trong phòng phỏng vấn hội thoại: id câu hỏi, khoá nháp sessionStorage,
//   mã lỗi cần tải lại phiên, định dạng đồng hồ, thời gian đọc ước tính lời chào kết.
import type { Question } from '../types';

export type Lang = 'vi' | 'en';

export const qid = (q: Question): string => q.id || q._id || '';

export const draftKey = (sessionId: string, questionId: string) => `conversation_${sessionId}_${questionId}_draft`;

export const errorCode = (error: unknown): string | undefined => {
  if (error && typeof error === 'object') {
    const cause = (error as { cause?: unknown }).cause;
    if (cause && typeof cause === 'object' && typeof (cause as { code?: unknown }).code === 'string') {
      return (cause as { code: string }).code;
    }
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
};

// Loi nay nghia la phien da doi o noi khac (tab khac, gui lap): tai lai phien thay vi bao loi.
export const RELOAD_CODES = new Set(['STATE_CONFLICT', 'VERSION_CONFLICT', 'IDEMPOTENCY_CONFLICT']);

export function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// CLOSE-1: thoi gian doc uoc tinh loi chao khi khong co giong doc (tat loa): ~60 ms / ky tu, 6-20 s.
export const farewellReadMs = (text: string) => Math.min(20000, Math.max(6000, text.length * 60));
