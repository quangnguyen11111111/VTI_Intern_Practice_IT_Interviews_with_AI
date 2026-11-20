// Tác dụng: Kiểm thử ghép yêu cầu JD với bằng chứng trong CV.
import { describe, expect, it } from 'vitest';
import {
  computeDomainMatch,
  containsTerm,
  CvNonSkillEvidence,
  matchNonSkillRequirement,
  TEXT_MATCH_STRENGTH,
} from '../../src/services/fit/RequirementEvidenceMatcher';

function evidence(overrides: Partial<CvNonSkillEvidence> = {}): CvNonSkillEvidence {
  return {
    aiExtracted: true,
    totalYears: null,
    languages: [],
    educations: [],
    certificationNames: [],
    freeTextTerms: [],
    ...overrides,
  };
}

describe('containsTerm', () => {
  it('matches whole words only, so Java never matches inside JavaScript', () => {
    expect(containsTerm('Kinh nghiệm JavaScript', 'Java')).toBe(false);
    expect(containsTerm('Kinh nghiệm Java Spring', 'java')).toBe(true);
  });

  it('ignores diacritics, case and separators', () => {
    expect(containsTerm('Tiếng Anh giao tiếp', 'tieng anh')).toBe(true);
    expect(containsTerm('Dự án E-Commerce', 'ecommerce')).toBe(true);
  });
});

describe('matchNonSkillRequirement — EXPERIENCE', () => {
  it('compares overall years with the requirement minYears', () => {
    const req = { rawLabel: 'Ít nhất 3 năm kinh nghiệm', category: 'EXPERIENCE' as const, minYears: 3 };
    expect(matchNonSkillRequirement(req, evidence({ totalYears: 4 }), null)).toEqual({ presetMatch: 1, presetReasonCode: 'MATCHED' });
    const short = matchNonSkillRequirement(req, evidence({ totalYears: 1.5 }), null);
    expect(short.presetMatch).toBeCloseTo(0.5, 5);
    expect(short.presetReasonCode).toBe('YEARS_SHORT');
  });

  it('reads the years from the label, then falls back to the JD minYearsOverall', () => {
    const fromLabel = matchNonSkillRequirement(
      { rawLabel: '2+ years of experience', category: 'EXPERIENCE', minYears: null },
      evidence({ totalYears: 1 }),
      null
    );
    expect(fromLabel.presetMatch).toBeCloseTo(0.5, 5);
    const fromOverall = matchNonSkillRequirement(
      { rawLabel: 'Có kinh nghiệm làm sản phẩm', category: 'EXPERIENCE', minYears: null },
      evidence({ totalYears: 5 }),
      4
    );
    expect(fromOverall.presetMatch).toBe(1);
  });

  it('is UNVERIFIABLE when the CV states no total years', () => {
    const result = matchNonSkillRequirement({ rawLabel: '3 năm', category: 'EXPERIENCE', minYears: 3 }, evidence(), null);
    expect(result.presetMatch).toBeNull();
  });
});

describe('matchNonSkillRequirement — LANGUAGE', () => {
  const req = { rawLabel: 'Tiếng Anh đọc hiểu tài liệu', category: 'LANGUAGE' as const, minYears: null };

  it('is MET when the CV lists the language with a level', () => {
    const result = matchNonSkillRequirement(req, evidence({ languages: [{ language: 'English', level: 'TOEIC 750' }] }), null);
    expect(result).toEqual({ presetMatch: 1, presetReasonCode: 'MATCHED' });
  });

  it('counts a language certificate (IELTS) as evidence', () => {
    const result = matchNonSkillRequirement(req, evidence({ certificationNames: ['IELTS 6.5'] }), null);
    expect(result.presetMatch).toBe(1);
  });

  it('is MISSING for an AI-extracted CV without it, UNVERIFIABLE for a LEXICAL one', () => {
    expect(matchNonSkillRequirement(req, evidence(), null).presetMatch).toBe(0);
    expect(matchNonSkillRequirement(req, evidence({ aiExtracted: false }), null).presetMatch).toBeNull();
  });

  it('does not confuse Japanese with English', () => {
    const result = matchNonSkillRequirement(
      { rawLabel: 'Tiếng Nhật N3', category: 'LANGUAGE', minYears: null },
      evidence({ languages: [{ language: 'English', level: 'IELTS 7.0' }] }),
      null
    );
    expect(result.presetMatch).toBe(0);
  });
});

describe('matchNonSkillRequirement — EDUCATION', () => {
  const req = { rawLabel: 'Tốt nghiệp Đại học chuyên ngành CNTT', category: 'EDUCATION' as const, minYears: null };

  it('is MET for an IT degree and partial for a degree in another field', () => {
    expect(
      matchNonSkillRequirement(req, evidence({ educations: [{ degree: 'Kỹ sư', field: 'Công nghệ thông tin' }] }), null).presetMatch
    ).toBe(1);
    const other = matchNonSkillRequirement(req, evidence({ educations: [{ degree: 'Cử nhân', field: 'Kinh tế' }] }), null);
    expect(other.presetMatch).toBe(0.5);
    expect(other.presetReasonCode).toBe('RELATED_ONLY');
  });

  it('accepts any degree when the JD names no field', () => {
    const result = matchNonSkillRequirement(
      { rawLabel: 'Tốt nghiệp đại học', category: 'EDUCATION', minYears: null },
      evidence({ educations: [{ degree: 'Cử nhân', field: 'Kinh tế' }] }),
      null
    );
    expect(result.presetMatch).toBe(1);
  });
});

describe('matchNonSkillRequirement — SOFT / unmapped TECH', () => {
  it('never scores soft skills', () => {
    const result = matchNonSkillRequirement({ rawLabel: 'Giao tiếp tốt', category: 'SOFT', minYears: null }, evidence(), null);
    expect(result).toEqual({ presetMatch: null, presetReasonCode: 'UNVERIFIABLE_SOFT' });
  });

  it('gives text-only credit to a tech term outside the taxonomy that the CV mentions', () => {
    const req = { rawLabel: 'Kinh nghiệm với Kafka Streams', category: 'TECH' as const, minYears: null };
    expect(matchNonSkillRequirement(req, evidence({ freeTextTerms: ['Kafka'] }), null)).toEqual({
      presetMatch: TEXT_MATCH_STRENGTH,
      presetReasonCode: 'TEXT_MATCH_ONLY',
    });
    expect(matchNonSkillRequirement(req, evidence({ freeTextTerms: ['RabbitMQ'] }), null).presetMatch).toBeNull();
  });

  it('treats a missing category (legacy requirement) as TECH', () => {
    const result = matchNonSkillRequirement({ rawLabel: 'Communication skills', category: undefined, minYears: null }, evidence(), null);
    expect(result.presetMatch).toBeNull();
  });
});

describe('computeDomainMatch', () => {
  it('is neutral when the JD has no domain and unknown (0.5) when the CV lists none', () => {
    expect(computeDomainMatch([], ['fintech'])).toBeNull();
    expect(computeDomainMatch(['fintech'], [])).toBe(0.5);
  });

  it('matches through industry groups (fintech ~ ngân hàng) and rejects unrelated domains', () => {
    expect(computeDomainMatch(['fintech'], ['Ngân hàng'])).toBe(1);
    expect(computeDomainMatch(['ecommerce'], ['Thương mại điện tử'])).toBe(1);
    expect(computeDomainMatch(['fintech'], ['Giáo dục'])).toBe(0);
  });
});
