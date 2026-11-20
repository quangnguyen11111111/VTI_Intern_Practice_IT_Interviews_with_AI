// Tác dụng: Từ chối file xấu trước khi gọi AI (CV_NO_TEXT_LAYER, CV_UNREADABLE, CV_LAYOUT_COMPLEX,
//   CV_NOT_A_CV).
export type RejectReason = 'CV_NO_TEXT_LAYER' | 'CV_UNREADABLE' | 'CV_LAYOUT_COMPLEX' | 'CV_NOT_A_CV';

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
}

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
  evaluate(rawText: string): GuardResult {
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
    const hasTextLayer = charCount >= 200;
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

    if (!hasTextLayer) {
      return {
        accepted: false,
        text,
        quality,
        rejectReason: 'CV_NO_TEXT_LAYER',
      };
    }

    if (alphaRatio < 0.45) {
      return { accepted: false, text, quality, rejectReason: 'CV_UNREADABLE' };
    }

    if (interleavingScore > 0.4) {
      return { accepted: false, text, quality, rejectReason: 'CV_LAYOUT_COMPLEX' };
    }

    if (sectionHits === 0 && charCount < 800) {
      return { accepted: false, text, quality, rejectReason: 'CV_NOT_A_CV' };
    }

    return { accepted: true, text, quality };
  }
}

export const REJECT_REASON_MESSAGES: Record<RejectReason, string> = {
  CV_NO_TEXT_LAYER: 'File là ảnh scan. Hãy xuất PDF có text hoặc dán nội dung.',
  CV_UNREADABLE: 'Không đọc được nội dung.',
  CV_LAYOUT_COMPLEX: 'CV nhiều cột nên bị đọc lẫn. Hãy dán nội dung thủ công.',
  CV_NOT_A_CV: 'File này có vẻ không phải CV.',
};
