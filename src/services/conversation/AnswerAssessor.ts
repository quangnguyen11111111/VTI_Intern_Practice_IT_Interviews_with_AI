// Tác dụng: Đánh giá cục bộ độ phủ ý chính của câu trả lời (0 token, không phải điểm chính thức).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: ConversationService.planNext (mỗi lượt trả lời).
 * coverage = 0,6 × (tổng trọng số ý chính trúng / tổng trọng số) + 0,4 × độ cụ thể. Không có ý chính → chỉ dùng độ cụ thể.
 * Ý chính "trúng" khi câu trả lời chứa một alias, hoặc chứa ≥ 50% từ khoá của nhãn (en hoặc vi).
 *   H1 (25/11/2026): alias / từ khoá ĐÃ CÓ trong câu hỏi không được tính (chỉ tính thuật ngữ người trả lời tự thêm).
 * Độ cụ thể: độ dài (đếm số từ KHÁC NHAU, nói lặp không được thêm) + số lần nhắc công nghệ; có số liệu / ngôi thứ
 *   nhất chỉ được cộng ở câu về bản thân (OPENING, CV_DEEP_DIVE, DISCOVERY, câu không có ý chính).
 * Câu kỹ thuật (không phải câu về bản thân) có ý chính mà không trúng ý nào → coverage ≤ 0,15 (WEAK): nói dài,
 *   chung chung không qua được.
 * Câu kiểu "không biết" (< 25 từ) bị chặn coverage ≤ 0,1. Kết quả chỉ để điều phối, KHÔNG phải điểm chính thức.
 * keyPointReport (Phase 4): cùng hàm so khớp, trả từng ý chính đã nêu / còn thiếu cho trang kết quả (sau khi chấm xong).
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
  // H1: noi dung cau hoi (en, vi) -> tu da co trong cau hoi khong tinh la trung y chinh.
  questionText?: Array<string | null | undefined>;
  // H1: giai doan / loai cau hoi -> chi cau ve ban than moi duoc cong diem so lieu, ngoi thu nhat.
  phase?: string | null;
  questionType?: string | null;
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
// H1: cau ky thuat co y chinh nhung khong trung y nao -> tran coverage (duoi GREY_ZONE_LOW => WEAK).
export const NO_KEY_POINT_CAP = 0.15;
// H1: cau hoi ve ban than: so lieu + "toi/minh/I/we" la dau hieu cau tra loi cu the. O cau ly thuyet thi khong.
const PERSONAL_PHASES = new Set(['OPENING', 'CV_DEEP_DIVE']);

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

// normalize() giu dau "." (de giu "node.js"), nen dau cham CUOI TU ("btree.") lam alias ngan khong khop nguyen tu.
// Bo dau cham dung cuoi tu / cuoi cau truoc khi so khop.
function normalizeText(text: string): string {
  return normalize(text).replace(/\.+(?=\s|$)/g, '').replace(/\s+/g, ' ').trim();
}

function tokens(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
}

function containsPhrase(haystack: string, phrase: string): boolean {
  const p = normalizeText(phrase);
  if (p.length < 3) return false;
  return ` ${haystack} `.includes(` ${p} `) || (p.length >= 6 && haystack.includes(p));
}

// Ngu canh cau hoi da chuan hoa: alias / tu khoa co san trong cau hoi bi loai khi so khop (H1).
interface QuestionContext {
  text: string;
  tokens: Set<string>;
}

function keyPointHit(answer: string, answerTokens: Set<string>, kp: AssessKeyPoint, question: QuestionContext): boolean {
  const usable = kp.aliases.filter((alias) => !question.text || !containsPhrase(question.text, alias));
  if (usable.some((alias) => containsPhrase(answer, alias))) return true;
  // Khong co alias khop: doi chieu tu khoa trong nhan (en hoac vi) — >= 50% tu khoa xuat hien.
  // Tu khoa da co trong cau hoi bi bo khoi ca tu so lan mau so: nhac lai cau hoi khong duoc tinh.
  for (const label of [kp.label.en, kp.label.vi]) {
    const words = [...new Set(tokens(label))].filter((w) => !question.tokens.has(w));
    if (words.length === 0) continue;
    const hit = words.filter((w) => answerTokens.has(w)).length;
    if (hit / words.length >= 0.5) return true;
  }
  return false;
}

// Do cu the cua cau tra loi: do dai (so tu khac nhau), cong nghe duoc nhac; voi cau ve ban than them so lieu,
// ngoi thu nhat (vai tro ban than).
function specificityOf(normalized: string, distinctWords: number, techMentions: number, personal: boolean): number {
  const lengthScore = distinctWords < 15 ? 0.1 : distinctWords < 40 ? 0.3 : distinctWords < 100 ? 0.5 : 0.6;
  const personalBonus = personal
    ? (HAS_NUMBER.test(normalized) ? 0.15 : 0) + (FIRST_PERSON.test(normalized) ? 0.15 : 0)
    : 0;
  return Math.min(1, lengthScore + personalBonus + 0.1 * Math.min(2, techMentions));
}

function questionContextOf(texts: AssessInput['questionText']): QuestionContext {
  const text = normalizeText((texts ?? []).filter(Boolean).join(' . '));
  return { text, tokens: new Set(text ? text.split(' ') : []) };
}

const round2 = (value: number) => Math.round(value * 100) / 100;

// Phase 4: tung y chinh da neu / con thieu (cung quy tac so khop voi assessAnswer) cho trang ket qua.
export interface KeyPointReportItem {
  label: { en: string; vi: string };
  covered: boolean;
}

export function keyPointReport(input: Pick<AssessInput, 'answer' | 'skipped' | 'expectedKeyPoints' | 'questionText'>): KeyPointReportItem[] {
  const kps = input.expectedKeyPoints.filter((kp) => kp.weight > 0);
  const normalized = input.skipped ? '' : normalizeText((input.answer ?? '').trim());
  if (!normalized) return kps.map((kp) => ({ label: kp.label, covered: false }));
  const answerTokens = new Set(normalized.split(' '));
  const question = questionContextOf(input.questionText);
  return kps.map((kp) => ({ label: kp.label, covered: keyPointHit(normalized, answerTokens, kp, question) }));
}

export function assessAnswer(input: AssessInput): AnswerAssessment {
  const raw = (input.answer ?? '').trim();
  const normalized = normalizeText(raw);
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
  const question = questionContextOf(input.questionText);
  const kps = input.expectedKeyPoints.filter((kp) => kp.weight > 0);
  const totalWeight = kps.reduce((sum, kp) => sum + kp.weight, 0);
  const missing: string[] = [];
  let covered = 0;
  for (const kp of kps) {
    if (keyPointHit(normalized, answerTokens, kp, question)) covered += kp.weight;
    else missing.push(kp.label.en);
  }
  const personal =
    kps.length === 0 || PERSONAL_PHASES.has(input.phase ?? '') || input.questionType === 'DISCOVERY';
  const specificity = specificityOf(normalized, answerTokens.size, input.techMentions ?? 0, personal);
  const kpCoverage = totalWeight > 0 ? covered / totalWeight : null;
  let coverage = kpCoverage === null ? specificity : 0.6 * kpCoverage + 0.4 * specificity;
  if (kpCoverage === 0 && !personal) coverage = Math.min(coverage, NO_KEY_POINT_CAP);
  if (dontKnow) coverage = Math.min(coverage, 0.1);
  coverage = round2(Math.max(0, Math.min(1, coverage)));

  const quality: AnswerQuality =
    dontKnow || coverage < GREY_ZONE_LOW ? 'WEAK' : coverage >= STRONG_THRESHOLD ? 'STRONG' : 'OK';
  return { coverage, quality, missingKeyPoints: missing, empty: false, dontKnow, wordCount };
}
