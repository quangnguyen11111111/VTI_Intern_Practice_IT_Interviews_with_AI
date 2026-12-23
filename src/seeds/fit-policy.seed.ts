// Tác dụng: Seed dữ liệu fit-policy. FITJ-5: trọng số v1 tách thành FIT_POLICY_V1 để script học trọng số dùng làm
//   điểm xuất phát.
import FitPolicy from '../models/fit-policy.model';

const CV_RULE_IDS = [
  'CV-R01', 'CV-R02', 'CV-R03', 'CV-R04', 'CV-R05',
  'CV-R06', 'CV-R07', 'CV-R08', 'CV-R09', 'CV-R10', 'CV-R11',
];

/** Trọng số FitPolicy v1 (seed). Các trường FITJ-5 để mặc định của schema (= cách chấm cũ). */
export const FIT_POLICY_V1 = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  necessityDefaultWeight: { MUST: 1.0, NICE: 0.5, PLUS: 0.25 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
  plusBonusMax: 5,
};

export const seedFitPolicy = async () => {
  console.log('🔄 Đang seed dữ liệu FitPolicy...');

  const existing = await FitPolicy.findOne({ version: 1 });
  if (existing) {
    console.log('ℹ️  FitPolicy v1 đã tồn tại, bỏ qua seed.');
    return;
  }

  await FitPolicy.create({
    version: 1,
    status: 'PUBLISHED',
    ...FIT_POLICY_V1,
    enabledCvRules: CV_RULE_IDS,
    publishedAt: new Date(),
  });

  console.log('✅ Đã seed FitPolicy v1 (PUBLISHED)');
};
