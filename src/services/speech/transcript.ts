// Tác dụng: Hậu xử lý bản chữ (chuẩn hoá, chặn output bất thường).
// P4-21: hau xu ly ban chu (0 token). Ban chu luon duoc nguoi dung xem va sua truoc khi gui,
// nen o day chi chuan hoa va chan dau ra bat thuong, khong tu sua noi dung.

// Trung voi gioi han candidateAnswer cua luot tra loi (interview.validator.ts).
export const MAX_TRANSCRIPT_CHARS = 5000;
// Noi nhanh hiem khi vuot ~25 ky tu/giay; 30 + 200 la bien rong de khong cat nham.
const CHARS_PER_SECOND_CEILING = 30;
const CHARS_SLACK = 200;
const MAX_HINTS = 30;
const MAX_HINT_LENGTH = 40;

export interface ProcessedTranscript {
  text: string;
  truncated: boolean;
  // Dai bat thuong so voi thoi luong ghi am (nghi provider bia them) — chi de ghi log.
  suspect: boolean;
}

export function postProcessTranscript(raw: string, durationMs: number): ProcessedTranscript {
  let text = (raw ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  let truncated = false;
  let suspect = false;
  const ceiling = Math.floor((Math.max(0, durationMs) / 1000) * CHARS_PER_SECOND_CEILING) + CHARS_SLACK;
  if (text.length > ceiling) {
    suspect = true;
    truncated = true;
    text = text.slice(0, ceiling).trim();
  }
  if (text.length > MAX_TRANSCRIPT_CHARS) {
    truncated = true;
    text = text.slice(0, MAX_TRANSCRIPT_CHARS);
  }
  return { text, truncated, suspect };
}

// Gop ten ky nang + bi danh y chinh thanh danh sach goi y thuat ngu cho STT.
export function buildTranscriptionHints(...groups: string[][]): string[] {
  const seen = new Set<string>();
  const hints: string[] = [];
  for (const group of groups) {
    for (const raw of group) {
      const term = (raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
      if (!term || term.length > MAX_HINT_LENGTH) continue;
      const key = term.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      hints.push(term);
      if (hints.length >= MAX_HINTS) return hints;
    }
  }
  return hints;
}
