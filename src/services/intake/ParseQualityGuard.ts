// Tác dụng: Từ chối file xấu hoặc sai loại trước khi gọi AI: CV (CV_NO_TEXT_LAYER, CV_UNREADABLE,
//   CV_LAYOUT_COMPLEX, CV_NOT_A_CV, CV_LOOKS_LIKE_JD) và JD (JD_NO_TEXT_LAYER, JD_UNREADABLE, JD_NOT_A_JD,
//   JD_LOOKS_LIKE_CV, CV_TOO_SHORT / JD_TOO_SHORT khi văn bản DÁN quá ngắn); loại tài liệu chấm bằng
//   DocumentKindClassifier (0 token).
import { DocumentKind, DocumentKindScores, judgeDocumentKind, scoreDocumentKind } from './DocumentKindClassifier';
import { AppError } from '../../utils/AppError';

export type RejectReason =
  | 'CV_NO_TEXT_LAYER'
  | 'CV_TOO_SHORT'
  | 'CV_UNREADABLE'
  | 'CV_LAYOUT_COMPLEX'
  | 'CV_NOT_A_CV'
  | 'CV_LOOKS_LIKE_JD'
  | 'JD_NO_TEXT_LAYER'
  | 'JD_TOO_SHORT'
  | 'JD_UNREADABLE'
  | 'JD_NOT_A_JD'
  | 'JD_LOOKS_LIKE_CV';

/** Lỗi phát hiện sau bước trích xuất (AI/LEXICAL), không phải từ ParseQualityGuard. */
export type PostExtractionRejectReason = 'CV_NO_CONTENT' | 'JD_NO_REQUIREMENTS';

export interface ParseQuality {
  charCount: number;
  hasTextLayer: boolean;
  alphaRatio: number;
  avgLineLength: number;
  interleavingScore: number;
  sectionHits: number;
  languageDetected: 'VI' | 'EN' | 'MIXED';
  confidence: number;
  warnings: string[];
}

export interface GuardResult {
  accepted: boolean;
  text: string;
  quality: ParseQuality;
  rejectReason?: RejectReason;
  kindScores: DocumentKindScores;
}

// JD thường ngắn hơn CV (một tin tuyển dụng vài dòng vẫn hợp lệ), nên ngưỡng "có chữ" thấp hơn.
// Đổi số này thì sửa cùng MIN_PASTED_CHARS ở client/src/features/Intake/pasted-text.ts (chặn sớm ô dán văn bản).
const MIN_TEXT_CHARS: Record<DocumentKind, number> = { CV: 200, JD: 80 };

const SECTION_HEADINGS = [
  'kinh nghiem', 'experience', 'work experience',
  'hoc van', 'education',
  'ky nang', 'skills', 'technical skills',
  'du an', 'projects',
  'chung chi', 'certifications', 'certificates',
  'muc tieu', 'objective', 'summary',
];

const VIETNAMESE_MARKERS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function stripDiacriticsLower(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function countSectionHits(normalizedText: string): number {
  let hits = 0;
  for (const heading of SECTION_HEADINGS) {
    if (normalizedText.includes(heading)) hits++;
  }
  return hits;
}

function detectLanguage(rawText: string): 'VI' | 'EN' | 'MIXED' {
  const hasVi = VIETNAMESE_MARKERS.test(rawText);
  const latinWordCount = (rawText.match(/\b[a-zA-Z]{3,}\b/g) || []).length;
  if (hasVi && latinWordCount > 20) return 'MIXED';
  return hasVi ? 'VI' : 'EN';
}

function computeInterleavingScore(lines: string[]): number {
  if (lines.length === 0) return 0;
  // A line with >= 2 capitalized clusters separated by a wide gap (>8 spaces) is a
  // telltale sign the PDF parser read a two-column CV left-to-right across both columns.
  const pattern = /[A-ZÀ-Ỹ][\p{L}.&-]*(?:\s[A-ZÀ-Ỹ][\p{L}.&-]*)*\s{8,}[A-ZÀ-Ỹ][\p{L}.&-]*/u;
  const hits = lines.filter((line) => pattern.test(line)).length;
  return hits / lines.length;
}

export class ParseQualityGuard {
  // options.pasted: nguoi dung DAN chu (khong tai file). Khi do chu qua ngan la "qua ngan", khong phai "anh scan" (F-11).
  evaluate(rawText: string, expected: DocumentKind = 'CV', options: { pasted?: boolean } = {}): GuardResult {
    const text = rawText.replace(/\r\n/g, '\n');
    const compact = text.replace(/[ \t]+/g, ' ').trim();
    const charCount = compact.replace(/\s/g, '').length;
    const lines = text.split('\n').filter((l) => l.trim().length > 0);
    const alphaCount = (compact.match(/\p{L}/gu) || []).length;
    const alphaRatio = charCount > 0 ? alphaCount / charCount : 0;
    const avgLineLength = lines.length > 0 ? charCount / lines.length : 0;
    const interleavingScore = computeInterleavingScore(lines);
    const normalized = stripDiacriticsLower(compact);
    const sectionHits = countSectionHits(normalized);
    const hasTextLayer = charCount >= MIN_TEXT_CHARS[expected];
    const languageDetected = detectLanguage(text);

    const warnings: string[] = [];
    let confidence = 1;
    if (interleavingScore > 0.15) {
      warnings.push('Có dấu hiệu CV bố cục nhiều cột có thể bị đọc lẫn nội dung.');
      confidence -= 0.2;
    }
    if (sectionHits < 2) {
      warnings.push('Không nhận diện đủ các mục CV tiêu chuẩn (Kinh nghiệm, Kỹ năng, Học vấn...).');
      confidence -= 0.2;
    }
    confidence = Math.min(1, Math.max(0, confidence));

    const quality: ParseQuality = {
      charCount,
      hasTextLayer,
      alphaRatio,
      avgLineLength,
      interleavingScore,
      sectionHits,
      languageDetected,
      confidence,
      warnings,
    };

    const kindScores = scoreDocumentKind(text);
    const reject = (rejectReason: RejectReason): GuardResult => ({ accepted: false, text, quality, rejectReason, kindScores });

    if (!hasTextLayer) {
      if (options.pasted) return reject(expected === 'CV' ? 'CV_TOO_SHORT' : 'JD_TOO_SHORT');
      return reject(expected === 'CV' ? 'CV_NO_TEXT_LAYER' : 'JD_NO_TEXT_LAYER');
    }
    if (alphaRatio < 0.45) return reject(expected === 'CV' ? 'CV_UNREADABLE' : 'JD_UNREADABLE');
    // JD bố cục nhiều cột chỉ cảnh báo: nội dung vẫn dùng được để lấy yêu cầu.
    if (expected === 'CV' && interleavingScore > 0.4) return reject('CV_LAYOUT_COMPLEX');

    const verdict = judgeDocumentKind(kindScores, expected);
    if (verdict === 'LOOKS_LIKE_OTHER_KIND') return reject(expected === 'CV' ? 'CV_LOOKS_LIKE_JD' : 'JD_LOOKS_LIKE_CV');
    if (verdict === 'NOT_EXPECTED_KIND') return reject(expected === 'CV' ? 'CV_NOT_A_CV' : 'JD_NOT_A_JD');

    return { accepted: true, text, quality, kindScores };
  }
}

export const REJECT_REASON_MESSAGES: Record<RejectReason | PostExtractionRejectReason, string> = {
  CV_NO_TEXT_LAYER: 'File là ảnh scan. Hãy xuất PDF có text hoặc dán nội dung.',
  CV_TOO_SHORT: `Nội dung CV quá ngắn (cần ít nhất ${MIN_TEXT_CHARS.CV} ký tự, không tính khoảng trắng). Hãy dán đầy đủ CV.`,
  CV_UNREADABLE: 'Không đọc được nội dung.',
  CV_LAYOUT_COMPLEX: 'CV nhiều cột nên bị đọc lẫn. Hãy dán nội dung thủ công.',
  CV_NOT_A_CV:
    'File này có vẻ không phải CV: không thấy các mục quen thuộc như Kinh nghiệm, Học vấn, Kỹ năng, Dự án hay mốc thời gian làm việc.',
  CV_LOOKS_LIKE_JD:
    'File này giống một bản mô tả công việc (JD) hơn là CV. Hãy tải JD ở bước JD và tải CV của bạn ở đây.',
  CV_NO_CONTENT:
    'Không tìm thấy kỹ năng, kinh nghiệm, dự án hay học vấn nào trong CV. Hãy kiểm tra lại file hoặc dán nội dung CV.',
  JD_NO_TEXT_LAYER: 'JD là ảnh scan hoặc quá ngắn. Hãy dùng PDF có chữ hoặc dán nội dung JD.',
  JD_TOO_SHORT: `Nội dung JD quá ngắn (cần ít nhất ${MIN_TEXT_CHARS.JD} ký tự, không tính khoảng trắng). Hãy dán đầy đủ JD.`,
  JD_UNREADABLE: 'Không đọc được nội dung JD.',
  JD_NOT_A_JD:
    'File này có vẻ không phải mô tả công việc (JD): không thấy các phần như Mô tả công việc, Yêu cầu, Trách nhiệm hay Quyền lợi.',
  JD_LOOKS_LIKE_CV: 'File này giống một CV hơn là JD. Hãy tải CV ở bước CV và tải JD của vị trí ứng tuyển ở đây.',
  JD_NO_REQUIREMENTS: 'Không tìm thấy yêu cầu công việc nào trong JD. Hãy kiểm tra lại file hoặc dán nội dung JD.',
};

/** Ném lỗi 422 với mã + thông báo tiếng Việt tương ứng. */
export function rejectionError(reason: RejectReason | PostExtractionRejectReason): AppError {
  return new AppError(REJECT_REASON_MESSAGES[reason], 422, reason);
}
