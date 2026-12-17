// Tác dụng: Kiểm thử chống bịa đặt khi AI viết lại CV.
import { describe, expect, it } from 'vitest';
import {
  auditRewrite,
  extractPlaceholders,
  findInventedClaim,
  hasInventedNumbers,
  templateRewrite,
} from '../../src/services/fit/RewriteGuard';
import { compareAssessments } from '../../src/services/fit/FitComparison';
import {
  calibrationReport,
  parseHumanRatings,
  spearman,
  withinJdOrderAgreement,
} from '../../src/services/fit/FitCalibration';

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

// MATCH-2 bước 5: thử Gemini thật, "bằng ReactJS" bị viết lại thành "bằng Next.js".
describe('RewriteGuard.auditRewrite — tráo công nghệ của câu gốc', () => {
  const original = 'Xây dựng trang quản lý đơn hàng bằng ReactJS và TypeScript.';
  const audit = (suggested: string, after: string[], rename: { from: string; to: string } | null = null, originalSkillIds: string[] | undefined = ['react', 'ts']) =>
    auditRewrite({
      suggested,
      original,
      backingText: `${original} Next.js HTML`,
      skillIdsInSuggestion: after,
      allowedSkillIds: new Set(['react', 'ts', 'next', 'html']),
      originalSkillIds,
      rename,
    });

  it('loại câu bỏ công nghệ cũ rồi thêm công nghệ khác, dù cả hai đều được phép nêu', () => {
    expect(audit('Xây dựng trang quản lý đơn hàng bằng Next.js và TypeScript.', ['next', 'ts'])).toBe('SWAPPED_SKILL');
  });

  it('cho phép chỉ thêm, chỉ bớt, và đổi đúng cặp tên của RENAME', () => {
    expect(audit('Xây dựng trang quản lý đơn hàng bằng ReactJS, TypeScript và HTML.', ['react', 'ts', 'html'])).toBeNull();
    expect(audit('Xây dựng trang quản lý đơn hàng bằng ReactJS.', ['react'])).toBeNull();
    expect(audit('Xây dựng trang đơn hàng bằng HTML và TypeScript.', ['html', 'ts'], { from: 'react', to: 'html' })).toBeNull();
    expect(audit('Xây dựng trang đơn hàng bằng HTML và Next.js.', ['html', 'next'], { from: 'react', to: 'html' })).toBe('SWAPPED_SKILL');
  });

  it('câu mới (không viết lại câu nào) không áp luật này', () => {
    expect(
      auditRewrite({ suggested: 'Viết trang bằng Next.js', original: '', backingText: original, skillIdsInSuggestion: ['next'], allowedSkillIds: new Set(['next']) })
    ).toBeNull();
  });
});

// F-04: bịa đặt không có chữ số (báo cáo kiểm thử 26/11, luồng L6).
describe('RewriteGuard.auditRewrite — bịa đặt không có chữ số (F-04)', () => {
  const source = 'Xây dựng trang quản lý sản phẩm bằng React cho đồ án môn học.';
  const audit = (suggested: string, backingText = `${source} React`) =>
    auditRewrite({ suggested, backingText, original: source, skillIdsInSuggestion: [], allowedSkillIds: new Set() });

  it('loại đúng câu tái hiện của báo cáo: vai trò + quy mô bịa', () => {
    expect(
      audit('Trưởng nhóm, dẫn dắt cả team xây dựng trang quản lý sản phẩm bằng React phục vụ hàng nghìn người dùng.')
    ).not.toBeNull();
  });

  it.each([
    ['Tối ưu trang quản lý sản phẩm bằng React, giảm bốn mươi phần trăm thời gian tải.', 'INVENTED_NUMBER'],
    ['Xây dựng trang quản lý sản phẩm bằng React phục vụ hàng nghìn người dùng.', 'INVENTED_NUMBER'],
    ['Built a React product page used by thousands of users.', 'INVENTED_NUMBER'],
    ['Xây dựng hai module quản lý sản phẩm bằng React.', 'INVENTED_NUMBER'],
    ['Trưởng nhóm phát triển trang quản lý sản phẩm bằng React.', 'INVENTED_ROLE'],
    ['Dẫn dắt nhóm xây dựng trang quản lý sản phẩm bằng React.', 'INVENTED_ROLE'],
    ['Led the development of a React product management page.', 'INVENTED_ROLE'],
    ['Mentored juniors while building a React product page.', 'INVENTED_ROLE'],
    ['Xây dựng trang quản lý sản phẩm bằng React cho khách hàng doanh nghiệp thực tế.', 'INVENTED_CONTEXT'],
    ['Deployed a React product page to production.', 'INVENTED_CONTEXT'],
    ['Thiết kế kiến trúc microservice chịu tải cao cho trang quản lý sản phẩm bằng React.', 'INVENTED_CONTEXT'],
    ['Built a React product page that handles high load.', 'INVENTED_CONTEXT'],
  ])('loại: %s → %s', (suggested, reason) => {
    expect(audit(suggested)).toBe(reason);
  });

  it('giữ câu chỉ đổi câu chữ, có [placeholder] cho quy mô', () => {
    expect(audit('Phát triển trang quản lý sản phẩm bằng React (đồ án môn học), giúp [kết quả đo được].')).toBeNull();
    expect(audit('Xây dựng trang quản lý sản phẩm bằng React, phục vụ [số người dùng] người dùng.')).toBeNull();
  });

  it('không loại nhầm: "quản lý" là tên chức năng, "lead to" là "dẫn tới", "BA" là vai trò, "ngắn" không phải "ngàn"', () => {
    expect(audit('Thiết kế trang quản lý sản phẩm bằng React, rút ngắn thao tác nhập liệu.')).toBeNull();
    expect(audit('Refactored the React product page, which could lead to [X%] faster loading.')).toBeNull();
    expect(audit('Phối hợp với BA để xây dựng trang quản lý sản phẩm bằng React.')).toBeNull();
  });

  it('có căn cứ trong CV gốc thì không loại (kể cả CV gõ không dấu, hoặc ghi bằng chữ số)', () => {
    const lead = 'Truong nhom 4 nguoi, xay dung web ban hang cho khach hang bang React';
    expect(
      auditRewrite({
        suggested: 'Trưởng nhóm bốn người, xây dựng web bán hàng bằng React cho khách hàng.',
        backingText: lead,
        original: lead,
        skillIdsInSuggestion: [],
        allowedSkillIds: new Set(),
      })
    ).toBeNull();
    expect(findInventedClaim('Tối ưu hai dịch vụ', 'Tối ưu 2 dịch vụ')).toBeNull();
    // Giới hạn đã biết: số ghép bằng chữ không quy đổi ra chữ số, nên "hai mươi" ≠ "20" → vẫn loại.
    expect(findInventedClaim('Giảm hai mươi phần trăm độ trễ', 'Giảm 20% độ trễ')?.reason).toBe('INVENTED_NUMBER');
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

  it('F-17: đọc CSV nhãn người, bỏ dòng chưa chấm và điểm ngoài 0–100', () => {
    const csv = ['pairId,rater,score,note', 'FC01,hr1,80,ok', 'FC02,hr1,,', 'FC03,hr2,120,', 'FC04, hr2 , 35 ,', ''].join('\n');
    expect(parseHumanRatings(csv)).toEqual([
      { pairId: 'FC01', rater: 'hr1', score: 80 },
      { pairId: 'FC04', rater: 'hr2', score: 35 },
    ]);
  });

  it('F-17: đúng thứ tự trong cùng JD chỉ so cặp CV cùng JD, nhãn chênh đủ lớn; engine bằng nhau tính sai', () => {
    const pairs = [
      { pairId: 'A1', jdId: 'A' },
      { pairId: 'A2', jdId: 'A' },
      { pairId: 'A3', jdId: 'A' },
      { pairId: 'B1', jdId: 'B' },
    ];
    const label: Record<string, number> = { A1: 90, A2: 50, A3: 45, B1: 10 };
    const engine: Record<string, number> = { A1: 70, A2: 70, A3: 30, B1: 99 };
    // A1-A2: engine bằng nhau → sai; A1-A3: đúng; A2-A3: nhãn chênh 5 < 10 → bỏ; B1 khác JD → không so.
    expect(withinJdOrderAgreement(pairs, (id) => label[id], (id) => engine[id], 10)).toEqual({ agree: 1, total: 2 });
  });
});
