// Tác dụng: Kiểm thử H3: kỹ năng AI trích từ CV mà tên/alias (hoặc kỹ năng con) không có trong chữ CV bị đánh dấu
//   textVerified false, hạ về INFERRED, bỏ số năm, giảm độ mạnh; kỹ năng có thật giữ nguyên; nhánh LEXICAL luôn true.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import {
  supportedSkillIds,
  UNVERIFIED_STRENGTH_FACTOR,
  verifySkillsAgainstText,
} from '../../src/services/intake/skill-text-verification';
import { DocumentExtractionService } from '../../src/services/intake/DocumentExtractionService';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { IAiProvider } from '../../src/domain/interview/types';
import { ISkillNode } from '../../src/models/skill-node.model';

describe('supportedSkillIds / verifySkillsAgainstText (hàm thuần)', () => {
  const parentOf = new Map<string, string | null>([
    ['JS', null],
    ['REACT', 'JS'],
    ['K8S', null],
  ]);

  it('kỹ năng con có trong CV thì kỹ năng cha (AI suy ra) cũng được tính là có', () => {
    expect([...supportedSkillIds(['REACT'], parentOf)].sort()).toEqual(['JS', 'REACT']);
    expect(supportedSkillIds(['JS'], parentOf).has('REACT')).toBe(false);
  });

  it('dữ liệu cha-con bị vòng lặp không làm treo', () => {
    const loop = new Map<string, string | null>([['A', 'B'], ['B', 'A']]);
    expect([...supportedSkillIds(['A'], loop)].sort()).toEqual(['A', 'B']);
  });

  it('kỹ năng không có trong CV: INFERRED, bỏ số năm, độ mạnh × 0,5, textVerified false', () => {
    const base = { source: 'SKILL_SECTION', lastUsedYear: 2025, mentions: 2 };
    const [k8s, react] = verifySkillsAgainstText(
      [
        { ...base, skillId: 'K8S', evidence: 'EXPLICIT', yearsUsed: 3, strength: 0.8 },
        { ...base, skillId: 'REACT', evidence: 'EXPLICIT', yearsUsed: 2, strength: 0.7 },
      ],
      supportedSkillIds(['REACT'], parentOf)
    );
    expect(k8s).toMatchObject({ evidence: 'INFERRED', yearsUsed: null, strength: 0.8 * UNVERIFIED_STRENGTH_FACTOR, textVerified: false });
    expect(react).toMatchObject({ evidence: 'EXPLICIT', yearsUsed: 2, strength: 0.7, textVerified: true });
  });
});

describe('DocumentExtractionService hậu kiểm kỹ năng AI (H3)', () => {
  const node = (code: string, aliases: string[], parentId: mongoose.Types.ObjectId | null = null) =>
    ({ _id: new mongoose.Types.ObjectId(), code, aliases, parentId, relatedIds: [] }) as unknown as ISkillNode;
  const js = node('JAVASCRIPT', ['javascript', 'js']);
  const react = node('REACT', ['react', 'reactjs'], js._id as mongoose.Types.ObjectId);
  const k8s = node('KUBERNETES', ['kubernetes', 'k8s']);
  const nodes = [js, react, k8s];
  const skillNodeRepo = { findAllActive: async () => nodes, findByAliases: async () => nodes } as unknown as ISkillNodeRepository;

  // AI khai 3 ky nang; CV chi co React. JavaScript suy ra tu React (hop le), Kubernetes la bia.
  const aiCv = {
    totalYears: 3,
    skills: [
      { skillCode: 'REACT', evidence: 'EXPLICIT', source: 'SKILL_SECTION', yearsUsed: 3, lastUsedYear: 2026, mentions: 3 },
      { skillCode: 'JAVASCRIPT', evidence: 'INFERRED', source: 'EXPERIENCE', yearsUsed: 3, lastUsedYear: 2026, mentions: 1 },
      { skillCode: 'KUBERNETES', evidence: 'EXPLICIT', source: 'SKILL_SECTION', yearsUsed: 3, lastUsedYear: 2026, mentions: 2 },
    ],
    experiences: [{ title: 'Frontend Developer', fromYear: 2023, toYear: null, skillCodes: ['REACT'], hasQuantifiedImpact: false }],
    projects: [],
    educations: [{ degree: 'Kỹ sư', field: 'CNTT', graduationYear: 2022 }],
    certifications: [],
    unmappedTerms: [],
  };
  const provider: IAiProvider = {
    generateQuestions: async () => { throw new Error('unused'); },
    evaluateAnswers: async () => { throw new Error('unused'); },
    extractDocument: async () => ({ data: aiCv, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } }),
  };
  const CV_TEXT =
    'Kinh nghiệm\nFrontend Developer 2023 - nay, xây dựng giao diện bằng React.\nKỹ năng\nReact, HTML, CSS\nHọc vấn\nĐại học CNTT 2022\n'.repeat(4);

  const run = async (ai: IAiProvider) => {
    let created: any = null;
    const repo: Partial<ICandidateProfileRepository> = {
      findByUserAndHash: async () => null,
      create: async (data) => { created = data; return data as any; },
    };
    const service = new DocumentExtractionService(ai, skillNodeRepo, repo as ICandidateProfileRepository, {} as IJobRequirementProfileRepository, new SkillNormalizer(skillNodeRepo));
    await service.extractCandidateProfile({ userId: 'u1', label: 'CV', rawText: CV_TEXT, sourceFormat: 'PASTED' });
    const byId = new Map(created.skills.map((s: any) => [String(s.skillId), s]));
    return { created, skill: (n: ISkillNode) => byId.get(String(n._id)) as any };
  };

  it('kỹ năng AI bịa (không có trong CV) bị đánh dấu và hạ bằng chứng; kỹ năng có thật / suy ra từ con giữ nguyên', async () => {
    const { skill } = await run(provider);
    expect(skill(react)).toMatchObject({ evidence: 'EXPLICIT', yearsUsed: 3, textVerified: true });
    expect(skill(js)).toMatchObject({ evidence: 'INFERRED', yearsUsed: 3, textVerified: true });
    const fake = skill(k8s);
    expect(fake).toMatchObject({ evidence: 'INFERRED', yearsUsed: null, textVerified: false });
    expect(fake.strength).toBeLessThan(skill(react).strength);
  });

  it('nhánh LEXICAL (AI lỗi) dò thẳng từ chữ CV nên mọi kỹ năng đều textVerified true', async () => {
    const failing: IAiProvider = { ...provider, extractDocument: async () => { throw new Error('ai down'); } };
    const { created } = await run(failing);
    expect(created.extractionMode).toBe('LEXICAL');
    expect(created.skills.length).toBeGreaterThan(0);
    expect(created.skills.every((s: any) => s.textVerified === true)).toBe(true);
  });
});
