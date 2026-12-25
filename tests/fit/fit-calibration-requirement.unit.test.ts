// Tác dụng: Kiểm thử FITJ-2: thang mức đáp ứng từng yêu cầu (engine → mức), đọc CSV nhãn theo yêu cầu, độ đồng ý +
//   kappa có trọng số, và đóng băng / nạp lại hồ sơ bóc tách (đổi id kỹ năng ↔ mã) của bộ hiệu chuẩn Fit.
import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import {
  engineRequirementLevel,
  parseRequirementRatings,
  requirementAgreement,
  splitCsvLine,
} from '../../src/services/fit/FitCalibration';
import { freezeProfile, textHash, thawProfile } from '../../src/scripts/fit-calibration-frozen';
import { CALIBRATION_JDS, CALIBRATION_PAIRS } from '../../src/scripts/fit-calibration-set';

describe('FITJ-2 mức đáp ứng từng yêu cầu', () => {
  it('đổi kết quả engine sang cùng thang với người chấm', () => {
    expect(engineRequirementLevel({ status: 'MET', matchVia: 'EXACT' })).toBe('DU');
    expect(engineRequirementLevel({ status: 'PARTIAL', matchVia: 'HIERARCHY' })).toBe('MOT_PHAN');
    expect(engineRequirementLevel({ status: 'WEAK_EVIDENCE', matchVia: 'EXACT' })).toBe('MOT_PHAN');
    expect(engineRequirementLevel({ status: 'WEAK_EVIDENCE', matchVia: 'RELATED' })).toBe('CHUYEN_DOI');
    expect(engineRequirementLevel({ status: 'MISSING', matchVia: 'NONE' })).toBe('KHONG_CO');
    expect(engineRequirementLevel({ status: 'UNVERIFIABLE', matchVia: 'NONE' })).toBe('KHONG_XET');
  });

  it('FITJ-3: có phán quyết thì lấy mức của người phán; DU chỉ ở mục Kỹ năng (không MET) là MOT_PHAN', () => {
    expect(engineRequirementLevel({ status: 'PARTIAL', matchVia: 'RELATED', judgeLevel: 'MOT_PHAN' })).toBe('MOT_PHAN');
    expect(engineRequirementLevel({ status: 'MET', matchVia: 'NONE', judgeLevel: 'DU' })).toBe('DU');
    expect(engineRequirementLevel({ status: 'WEAK_EVIDENCE', matchVia: 'EXACT', judgeLevel: 'DU' })).toBe('MOT_PHAN');
    expect(engineRequirementLevel({ status: 'MISSING', matchVia: 'EXACT', judgeLevel: 'KHONG_CO' })).toBe('KHONG_CO');
    expect(engineRequirementLevel({ status: 'MISSING', matchVia: 'NONE', judgeLevel: null })).toBe('KHONG_CO');
  });

  it('tách dòng CSV có dấu phẩy và ngoặc kép trong ô', () => {
    expect(splitCsvLine('FC01,r1,an,DU,"JavaScript, ReactJS","nói ""rõ"""')).toEqual([
      'FC01',
      'r1',
      'an',
      'DU',
      'JavaScript, ReactJS',
      'nói "rõ"',
    ]);
  });

  it('đọc CSV nhãn theo yêu cầu, bỏ dòng thiếu người chấm hoặc mức lạ, nhận chữ thường', () => {
    const csv = [
      'pairId,requirementId,rater,level,requirement,note',
      'FC01,r1,an,du,"JavaScript, ReactJS",',
      'FC01,r2,an,CHUYEN_DOI,TypeScript,',
      'FC01,r3,,DU,Git,',
      'FC01,r4,an,TOT,Jest,',
      '',
    ].join('\n');
    expect(parseRequirementRatings(csv)).toEqual([
      { pairId: 'FC01', requirementId: 'r1', rater: 'an', level: 'DU' },
      { pairId: 'FC01', requirementId: 'r2', rater: 'an', level: 'CHUYEN_DOI' },
    ]);
  });

  it('độ đồng ý: trùng hoàn toàn → kappa 1; bỏ yêu cầu KHONG_XET; lệch một bậc vẫn tính "lệch ≤ 1"', () => {
    const same = requirementAgreement([
      { a: 'DU', b: 'DU' },
      { a: 'KHONG_CO', b: 'KHONG_CO' },
      { a: 'MOT_PHAN', b: 'MOT_PHAN' },
      { a: 'KHONG_XET', b: 'DU' },
    ]);
    expect(same).toMatchObject({ n: 3, skipped: 1, exact: 1, withinOne: 1 });
    expect(same.kappa).toBeCloseTo(1);

    const offByOne = requirementAgreement([
      { a: 'DU', b: 'MOT_PHAN' },
      { a: 'KHONG_CO', b: 'KHONG_CO' },
      { a: 'CHUYEN_DOI', b: 'KHONG_CO' },
      { a: 'MOT_PHAN', b: 'MOT_PHAN' },
    ]);
    expect(offByOne.exact).toBe(0.5);
    expect(offByOne.withinOne).toBe(1);
    expect(offByOne.kappa!).toBeGreaterThan(0.5);
    expect(offByOne.kappa!).toBeLessThan(1);

    // Ngược thứ tự hoàn toàn: kappa âm.
    const reversed = requirementAgreement([
      { a: 'DU', b: 'KHONG_CO' },
      { a: 'KHONG_CO', b: 'DU' },
    ]);
    expect(reversed.kappa!).toBeLessThan(0);
    expect(requirementAgreement([{ a: 'KHONG_XET', b: 'DU' }])).toMatchObject({ n: 0, kappa: null });
  });
});

describe('FITJ-2 đóng băng hồ sơ bóc tách', () => {
  const react = new Types.ObjectId();
  const frontend = new Types.ObjectId();
  const idToRef = new Map([
    [react.toString(), 'skill:REACT'],
    [frontend.toString(), 'role:FRONTEND_DEVELOPER'],
  ]);

  it('đổi id kỹ năng / role thành mã, bỏ định danh và hạn xoá, rồi nạp lại theo id của lần seed mới', () => {
    const profile = {
      _id: new Types.ObjectId(),
      userId: new Types.ObjectId(),
      createdAt: new Date('2026-12-23T00:00:00Z'),
      rawTextTtlAt: new Date('2026-12-24T00:00:00Z'),
      targetRoleIds: [frontend],
      skills: [{ _id: new Types.ObjectId(), skillId: react, yearsUsed: 2 }],
      experiences: [{ title: 'Frontend', skillIds: [react], fromYear: 2023 }],
      seniorityGuess: null,
    };
    const frozen = freezeProfile(profile, idToRef) as Record<string, any>;
    expect(frozen).toEqual({
      targetRoleIds: [{ $ref: 'role:FRONTEND_DEVELOPER' }],
      skills: [{ skillId: { $ref: 'skill:REACT' }, yearsUsed: 2 }],
      experiences: [{ title: 'Frontend', skillIds: [{ $ref: 'skill:REACT' }], fromYear: 2023 }],
      seniorityGuess: null,
    });
    // Qua JSON (đúng như ghi file) rồi nạp với id MỚI của lần seed khác.
    const newReact = new Types.ObjectId();
    const newFrontend = new Types.ObjectId();
    const thawed = thawProfile(
      JSON.parse(JSON.stringify(frozen)),
      new Map([
        ['skill:REACT', newReact],
        ['role:FRONTEND_DEVELOPER', newFrontend],
      ])
    ) as Record<string, any>;
    expect(thawed.skills[0].skillId).toBe(newReact);
    expect(thawed.experiences[0].skillIds[0]).toBe(newReact);
    expect(thawed.targetRoleIds[0]).toBe(newFrontend);
  });

  it('báo lỗi khi gặp id không rõ loại hoặc mã không còn trong seed, thay vì lưu / nạp id "chết"', () => {
    expect(() => freezeProfile({ skills: [{ skillId: new Types.ObjectId() }] }, idToRef)).toThrow(/\$\.skills\[0\]\.skillId/);
    expect(() => thawProfile({ skillId: { $ref: 'skill:DA_XOA' } }, new Map())).toThrow(/skill:DA_XOA/);
  });

  it('bộ hiệu chuẩn: mã cặp không trùng, mỗi cặp trỏ đúng một JD, mỗi chữ CV có mã băm riêng', () => {
    const ids = CALIBRATION_PAIRS.map((p) => p.pairId);
    expect(new Set(ids).size).toBe(ids.length);
    const jdIds = new Set(CALIBRATION_JDS.map((j) => j.id));
    expect(CALIBRATION_PAIRS.every((p) => jdIds.has(p.jdId))).toBe(true);
    expect(new Set(CALIBRATION_PAIRS.map((p) => textHash(p.cvText))).size).toBe(ids.length);
    expect(CALIBRATION_PAIRS.filter((p) => p.batch === 'FITJ-2')).toHaveLength(12);
  });
});
