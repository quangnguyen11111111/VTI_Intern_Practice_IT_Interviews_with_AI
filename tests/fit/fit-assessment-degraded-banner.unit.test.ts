// Tác dụng: Kiểm thử thông báo khi báo cáo Fit chạy ở chế độ giảm cấp (AI lỗi).
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { FitAssessmentService } from '../../src/services/fit/FitAssessmentService';
import { CvQualityLinter } from '../../src/services/fit/CvQualityLinter';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { IFitPolicyRepository } from '../../src/repositories/interfaces/IFitPolicyRepository';
import { IFitAssessmentRepository } from '../../src/repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';

const userId = new mongoose.Types.ObjectId().toString();
const candidateProfileId = new mongoose.Types.ObjectId().toString();
const jobProfileId = new mongoose.Types.ObjectId().toString();

const FAKE_POLICY = {
  version: 1,
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
  enabledCvRules: [] as string[],
};

function fakeCv(extractionMode: 'AI' | 'LEXICAL') {
  return {
    sourceHash: 'cv-hash',
    extractionMode,
    skills: [],
    experiences: [],
    projects: [],
    parseQuality: { hasTextLayer: true },
    hasPortfolioLink: false,
    totalYears: null,
    seniorityGuess: null,
  } as any;
}

function fakeJd(extractionMode: 'AI' | 'LEXICAL') {
  return {
    sourceHash: 'jd-hash',
    extractionMode,
    requirements: [],
    domain: null,
    roleId: null,
    levelId: null,
  } as any;
}

function makeService(cvExtractionMode: 'AI' | 'LEXICAL', jdExtractionMode: 'AI' | 'LEXICAL') {
  let saved: any = null;

  const candidateProfileRepo: Partial<ICandidateProfileRepository> = {
    findOne: async () => fakeCv(cvExtractionMode),
  };
  const jobRequirementProfileRepo: Partial<IJobRequirementProfileRepository> = {
    findOne: async () => fakeJd(jdExtractionMode),
  };
  const fitPolicyRepo: Partial<IFitPolicyRepository> = {
    findPublished: async () => FAKE_POLICY as any,
  };
  const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
    findByUserAndInputsHash: async () => null,
    findLatestForJob: async () => null,
    create: async (data: any) => {
      saved = data;
      return data;
    },
  };
  const skillNodeRepo: Partial<ISkillNodeRepository> = {
    findAllActive: async () => [],
  };

  const service = new FitAssessmentService(
    candidateProfileRepo as ICandidateProfileRepository,
    jobRequirementProfileRepo as IJobRequirementProfileRepository,
    fitPolicyRepo as IFitPolicyRepository,
    fitAssessmentRepo as IFitAssessmentRepository,
    skillNodeRepo as ISkillNodeRepository,
    new CvQualityLinter()
  );

  return { service, getSaved: () => saved };
}

describe('FitAssessmentService.assess — degraded-mode banner flag', () => {
  it('flags degradedInputs=true when the CV extraction fell back to LEXICAL', async () => {
    const { service, getSaved } = makeService('LEXICAL', 'AI');
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(getSaved().degradedInputs).toBe(true);
  });

  it('flags degradedInputs=true when the JD extraction fell back to LEXICAL', async () => {
    const { service, getSaved } = makeService('AI', 'LEXICAL');
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(getSaved().degradedInputs).toBe(true);
  });

  it('flags degradedInputs=false when both CV and JD were extracted via AI', async () => {
    const { service, getSaved } = makeService('AI', 'AI');
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(getSaved().degradedInputs).toBe(false);
  });
});
