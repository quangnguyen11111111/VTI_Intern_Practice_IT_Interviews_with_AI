// Tác dụng: Kiểm thử chống bịa đặt khi AI viết lại CV.
import { describe, expect, it } from 'vitest';
import { auditRewrite, extractPlaceholders, hasInventedNumbers, templateRewrite } from '../../src/services/fit/RewriteGuard';
import { compareAssessments } from '../../src/services/fit/FitComparison';
import { calibrationReport, spearman } from '../../src/services/fit/FitCalibration';

describe('RewriteGuard.hasInventedNumbers', () => {
  it('rejects a metric that is not in the candidate text', () => {
    expect(hasInventedNumbers('Giảm 40% thời gian phản hồi', 'Tối ưu API')).toBe(true);
  });

  it('accepts metrics written as [placeholders] and numbers already in the source', () => {
    expect(hasInventedNumbers('Giảm [X%] thời gian phản hồi cho 3 dịch vụ', 'Tối ưu 3 dịch vụ')).toBe(false);
  });

  it('does not treat digits inside names (S3, EC2, ES6) as metrics', () => {
    expect(hasInventedNumbers('Lưu file trên S3 và chạy EC2', '')).toBe(false);
  });
});

describe('RewriteGuard.auditRewrite', () => {
  const base = { backingText: 'Phát triển API bằng Node.js', original: 'Phát triển API', allowedSkillIds: new Set(['node']) };

  it('rejects a technology the CV does not back', () => {
    expect(auditRewrite({ ...base, suggested: 'Phát triển API bằng Node.js và Redis', skillIdsInSuggestion: ['node', 'redis'] })).toBe(
      'UNBACKED_SKILL'
    );
  });

  it('rejects an unchanged suggestion and accepts a grounded one', () => {
    expect(auditRewrite({ ...base, suggested: 'Phát triển  API', skillIdsInSuggestion: [] })).toBe('UNCHANGED');
    expect(
      auditRewrite({ ...base, suggested: 'Xây dựng REST API bằng Node.js, giảm [X%] độ trễ', skillIdsInSuggestion: ['node'] })
    ).toBeNull();
  });
});

describe('RewriteGuard.templateRewrite', () => {
  it('always returns placeholders instead of facts', () => {
    const { suggested } = templateRewrite({
      action: 'SURFACE',
      requirement: 'Kinh nghiệm Docker',
      targetSkill: 'Docker',
      matchedSkill: null,
      sectionTitle: 'Backend Developer',
      sourceText: '',
    });
    expect(suggested).toContain('Docker');
    expect(extractPlaceholders(suggested).length).toBeGreaterThan(0);
    expect(hasInventedNumbers(suggested, '')).toBe(false);
  });

  it('uses the JD wording for RENAME', () => {
    const { suggested } = templateRewrite({
      action: 'RENAME',
      requirement: 'ReactJS',
      targetSkill: 'React',
      matchedSkill: 'React Hooks',
      sectionTitle: null,
      sourceText: '',
    });
    expect(suggested).toContain('React (React Hooks)');
  });
});

describe('FitComparison.compareAssessments', () => {
  it('reports score delta and per-requirement improvements, improvements first', () => {
    const previous = {
      _id: 'prev',
      score: 40,
      band: 'STRETCH' as const,
      mustCoverage: 0.5,
      niceCoverage: 1,
      computedAt: new Date('2026-01-01'),
      breakdown: [
        { requirementId: 'REQ-01', status: 'MET' as const, matchStrength: 1 },
        { requirementId: 'REQ-02', status: 'MISSING' as const, matchStrength: 0 },
      ],
    };
    const current = {
      ...previous,
      _id: 'cur',
      score: 78,
      band: 'STRONG' as const,
      mustCoverage: 1,
      breakdown: [
        { requirementId: 'REQ-01', status: 'MET' as const, matchStrength: 1 },
        { requirementId: 'REQ-02', status: 'MET' as const, matchStrength: 0.9 },
      ],
    };
    const result = compareAssessments(previous, current, new Map([['REQ-02', 'Docker']]));
    expect(result.scoreDelta).toBe(38);
    expect(result.bandBefore).toBe('STRETCH');
    expect(result.bandAfter).toBe('STRONG');
    expect(result.improvedCount).toBe(1);
    expect(result.items[0]).toMatchObject({ requirementId: 'REQ-02', label: 'Docker', change: 'IMPROVED' });
    expect(result.items[1].change).toBe('UNCHANGED');
  });
});


describe('FitCalibration', () => {
  const bands = { STRONG: 75, MODERATE: 55, STRETCH: 35 };

  it('computes MAE, rank correlation, band agreement and inter-rater noise', () => {
    const report = calibrationReport(
      [
        { pairId: 'A', engineScore: 80, humanScores: [78, 82] },
        { pairId: 'B', engineScore: 50, humanScores: [60] },
        { pairId: 'C', engineScore: 20, humanScores: [25, 15] },
      ],
      bands
    );
    expect(report.pairCount).toBe(3);
    expect(report.mae).toBeCloseTo(10 / 3, 5);
    expect(report.spearman).toBeCloseTo(1, 5);
    expect(report.bandAgreement).toBeCloseTo(2 / 3, 5); // B: engine STRETCH vs human MODERATE
    expect(report.interRaterMae).toBeCloseTo(7, 5);
    expect(report.worstPairs[0].pairId).toBe('B');
  });

  it('handles ties with average ranks and needs at least 3 pairs', () => {
    expect(spearman([1, 2], [1, 2])).toBeNull();
    expect(spearman([10, 10, 30], [1, 2, 3])).toBeCloseTo(0.866, 3);
  });
});
