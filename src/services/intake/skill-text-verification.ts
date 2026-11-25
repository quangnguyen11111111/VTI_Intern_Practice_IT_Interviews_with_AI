// Tác dụng: Hậu kiểm kỹ năng AI trích từ CV (H3, 0 token): kỹ năng mà tên/alias của nó (hoặc của một kỹ năng
//   con) không xuất hiện trong chữ của CV bị đánh dấu `textVerified: false` và giảm bằng chứng trước khi vào Fit.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: DocumentExtractionService.extractCandidateProfile (chỉ nhánh AI; nhánh LEXICAL dò thẳng từ chữ
 *   nên luôn có trong CV).
 * Vì sao cần: prompt chỉ "dặn" AI không bịa; trước đây code chỉ kiểm khuôn (zod). AI gán EXPLICIT / 3 năm cho kỹ
 *   năng không có trong CV thì FitEngine nhân hệ số bằng chứng cao → điểm phù hợp bị thổi phồng, câu hỏi
 *   CV_DEEP_DIVE hỏi về thứ ứng viên chưa làm.
 * Quy tắc:
 *   - "Có trong CV" = SkillNormalizer.findAllExact(chữ CV) tìm thấy chính kỹ năng đó HOẶC một kỹ năng con/cháu
 *     (CV ghi "React" thì AI suy ra "JavaScript" là hợp lệ). findAllExact chỉ khớp alias chính xác, không fuzzy.
 *   - Không có trong CV → evidence INFERRED, yearsUsed null (không có chữ nào chứng minh số năm), strength × 0,5,
 *     textVerified false. Không xoá: có thể AI suy đúng từ mô tả công việc; người dùng xem cảnh báo và tự quyết
 *     ở bảng duyệt kỹ năng (ExtractionReview).
 */

export const UNVERIFIED_STRENGTH_FACTOR = 0.5;

export interface ExtractedSkill {
  skillId: string;
  evidence: 'EXPLICIT' | 'INFERRED';
  source: string;
  yearsUsed: number | null;
  lastUsedYear: number | null;
  strength: number;
  mentions: number;
}

export interface VerifiedSkill extends ExtractedSkill {
  textVerified: boolean;
}

// parentOf: skillId -> skillId cha (null o goc). foundInText: skillId do findAllExact tim thay trong CV.
export function supportedSkillIds(foundInText: Iterable<string>, parentOf: Map<string, string | null>): Set<string> {
  const supported = new Set<string>();
  for (const id of foundInText) {
    // Ky nang tim thay + toan bo to tien cua no (chan vong lap neu du lieu cha-con bi loi).
    let current: string | null | undefined = id;
    let guard = 0;
    while (current && !supported.has(current) && guard < 20) {
      supported.add(current);
      current = parentOf.get(current) ?? null;
      guard += 1;
    }
  }
  return supported;
}

export function verifySkillsAgainstText(skills: ExtractedSkill[], supported: Set<string>): VerifiedSkill[] {
  return skills.map((skill) => {
    if (supported.has(skill.skillId)) return { ...skill, textVerified: true };
    return {
      ...skill,
      evidence: 'INFERRED',
      yearsUsed: null,
      strength: Math.round(skill.strength * UNVERIFIED_STRENGTH_FACTOR * 1000) / 1000,
      textVerified: false,
    };
  });
}
