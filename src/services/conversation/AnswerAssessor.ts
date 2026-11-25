// Tác dụng: Đánh giá cục bộ độ phủ ý chính của câu trả lời (0 token, không phải điểm chính thức).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: ConversationService.planNext (mỗi lượt trả lời).
 * coverage = 0,6 × (tổng trọng số ý chính trúng / tổng trọng số) + 0,4 × độ cụ thể. Không có ý chính → chỉ dùng độ cụ thể.
 * Ý chính "trúng" khi câu trả lời chứa một alias, hoặc chứa ≥ 50% từ khoá của nhãn (en hoặc vi).
 * Độ cụ thể: độ dài + có số liệu + có ngôi thứ nhất (vai trò bản thân) + số lần nhắc công nghệ.
 * Câu kiểu "không biết" (< 25 từ) bị chặn coverage ≤ 0,1. Kết quả chỉ để điều phối, KHÔNG phải điểm chính thức.
 */
import { normalize } from '../taxonomy/SkillNormalizer';
import { AnswerQuality } from './interviewer-lines';

// Danh gia CUC BO mot cau tra loi (0 token) de quyet dinh hoi noi tiep / chuyen chu de / doi do kho.
// Day KHONG phai diem chinh thuc: AI van cham chi tiet mot lan cuoi buoi.

export interface AssessKeyPoint {
  label: { en: string; vi: string };
  weight: number;
  aliases: string[];
}

export interface AssessInput {
  answer: string | null | undefined;
  skipped?: boolean;
  expectedKeyPoints: AssessKeyPoint[];
  // So lan ung vien nhac toi ky nang/cong nghe (tu DemonstratedSkillDetector).
  techMentions?: number;
}

export interface AnswerAssessment {
  coverage: number;
  quality: AnswerQuality;
  // Nhan (en) cac y chinh chua duoc nhac toi — dung cho AI probe.
  missingKeyPoints: string[];
  empty: boolean;
  dontKnow: boolean;
  wordCount: number;
}

// Vung xam: tra loi co y nhung chua du -> dang de hoi noi tiep.
export const GREY_ZONE_LOW = 0.2;
export const GREY_ZONE_HIGH = 0.6;
export const STRONG_THRESHOLD = 0.65;

const DONT_KNOW_PATTERNS = [
  'khong biet',
  'chua biet',
  'khong ro',
  'chua ro',
  'khong nho',
  'chua tung',
  'chua lam',
  'chua co kinh nghiem',
  'khong co kinh nghiem',
  'bo qua',
  'i don t know',
  'i dont know',
  'dont know',
  'don t know',
  'no idea',
  'not sure',
  'never used',
  'no experience',
  'skip',
];

// Tu chung khong mang y nghia ky thuat khi doi chieu nhan y chinh.
const STOPWORDS = new Set([
  'about', 'with', 'that', 'this', 'from', 'into', 'when', 'what', 'which', 'their', 'there', 'have', 'your', 'least',
  'correctly', 'correct', 'precise', 'concrete', 'realistic', 'example', 'gives', 'explains', 'mentions', 'clear',
  'approaches', 'contrasts', 'definition', 'trong', 'nhung', 'duoc', 'nhu', 'cach', 'mot', 'cua', 'cac', 'voi', 'cho',
  'khi', 'dung', 'chinh', 'xac', 'cu', 'the', 'neu', 'giai', 'thich', 'dinh', 'nghia', 'hai', 'it', 'nhat',
]);

const FIRST_PERSON = /\b(toi|minh|em|chung toi|team minh|i|my|we|our)\b/;
const HAS_NUMBER = /\d/;

function tokens(text: string): string[] {
  return normalize(text)
    .split(' ')
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const p = normalize(phrase);
  if (p.length < 3) return false;
  return ` ${haystack} `.includes(` ${p} `) || (p.length >= 6 && haystack.includes(p));
}

function keyPointHit(answer: string, answerTokens: Set<string>, kp: AssessKeyPoint): boolean {
  if (kp.aliases.some((alias) => containsPhrase(answer, alias))) return true;
  // Khong co alias khop: doi chieu tu khoa trong nhan (en hoac vi) — >= 50% tu khoa xuat hien.
  for (const label of [kp.label.en, kp.label.vi]) {
    const words = [...new Set(tokens(label))];
    if (words.length === 0) continue;
    const hit = words.filter((w) => answerTokens.has(w)).length;
    if (hit / words.length >= 0.5) return true;
  }
  return false;
}

// Do cu the cua cau tra loi: do dai, so lieu, ngoi thu nhat (vai tro ban than), cong nghe duoc nhac.
function specificityOf(normalized: string, wordCount: number, techMentions: number): number {
  const lengthScore = wordCount < 15 ? 0.1 : wordCount < 40 ? 0.3 : wordCount < 100 ? 0.5 : 0.6;
  return Math.min(
    1,
    lengthScore +
      (HAS_NUMBER.test(normalized) ? 0.15 : 0) +
      (FIRST_PERSON.test(normalized) ? 0.15 : 0) +
      0.1 * Math.min(2, techMentions)
  );
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function assessAnswer(input: AssessInput): AnswerAssessment {
  const raw = (input.answer ?? '').trim();
  const normalized = normalize(raw);
  const wordCount = normalized ? normalized.split(' ').length : 0;
  const empty = input.skipped === true || wordCount === 0;
  if (empty) {
    return {
      coverage: 0,
      quality: 'SKIPPED',
      missingKeyPoints: input.expectedKeyPoints.map((kp) => kp.label.en),
      empty: true,
      dontKnow: false,
      wordCount,
    };
  }

  const dontKnow = wordCount < 25 && DONT_KNOW_PATTERNS.some((p) => ` ${normalized} `.includes(` ${p} `));
  const answerTokens = new Set(normalized.split(' '));
  const kps = input.expectedKeyPoints.filter((kp) => kp.weight > 0);
  const totalWeight = kps.reduce((sum, kp) => sum + kp.weight, 0);
  const missing: string[] = [];
  let covered = 0;
  for (const kp of kps) {
    if (keyPointHit(normalized, answerTokens, kp)) covered += kp.weight;
    else missing.push(kp.label.en);
  }
  const specificity = specificityOf(normalized, wordCount, input.techMentions ?? 0);
  const kpCoverage = totalWeight > 0 ? covered / totalWeight : null;
  let coverage = kpCoverage === null ? specificity : 0.6 * kpCoverage + 0.4 * specificity;
  if (dontKnow) coverage = Math.min(coverage, 0.1);
  coverage = round2(Math.max(0, Math.min(1, coverage)));

  const quality: AnswerQuality =
    dontKnow || coverage < GREY_ZONE_LOW ? 'WEAK' : coverage >= STRONG_THRESHOLD ? 'STRONG' : 'OK';
  return { coverage, quality, missingKeyPoints: missing, empty: false, dontKnow, wordCount };
}
