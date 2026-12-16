// Tác dụng: Kiểm thử log `intake.extracted` (TOKEN-1): bóc tách JD/CV ghi loại, chế độ (AI / LEXICAL / CACHE), số token
//   và thời gian; không bao giờ có chữ của tài liệu trong log.
import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { DocumentExtractionService, EXTRACTOR_VERSION } from '../../src/services/intake/DocumentExtractionService';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { createLogger, logger } from '../../src/infrastructure/logging/logger';
import { EXTRACTION_PROMPT_VERSION } from '../../src/services/ai/extraction-prompt';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { IAiProvider } from '../../src/domain/interview/types';
import { ISkillNode } from '../../src/models/skill-node.model';

const nodes = ['NODEJS'].map(
  (code) => ({ _id: new mongoose.Types.ObjectId(), code, aliases: [code.toLowerCase(), 'node.js'], parentId: null, relatedIds: [] }) as unknown as ISkillNode
);
const skillNodeRepo = { findAllActive: async () => nodes, findByAliases: async () => nodes } as unknown as ISkillNodeRepository;

const SECRET = 'SENTINEL_JD_TEXT_9F3A';
const JD_TEXT = `Mô tả công việc\nBackend developer cho sản phẩm SaaS ${SECRET}.\nYêu cầu\nNode.js required, at least 2 years.\nQuyền lợi\nLương tháng 13, bảo hiểm sức khoẻ.`;

const aiJdResponse = {
  domain: 'saas',
  employmentType: 'full-time',
  location: null,
  requirements: [{ rawLabel: 'Node.js 2 năm', skillCodes: ['NODEJS'], necessity: 'MUST', minYears: 2, category: 'TECH' }],
  responsibilities: [],
  benefits: [],
  unmappedTerms: [],
};

const provider = (extract: IAiProvider['extractDocument']): IAiProvider => ({
  generateQuestions: async () => { throw new Error('unused'); },
  evaluateAnswers: async () => { throw new Error('unused'); },
  extractDocument: extract,
});

const jdRepo = (cached: unknown = null): IJobRequirementProfileRepository =>
  ({
    findByUserAndHash: async () => cached,
    create: async (data: unknown) => data,
    update: async (_id: string, data: unknown) => data,
  }) as unknown as IJobRequirementProfileRepository;

const service = (ai: IAiProvider, repo: IJobRequirementProfileRepository) =>
  new DocumentExtractionService(ai, skillNodeRepo, {} as ICandidateProfileRepository, repo, new SkillNormalizer(skillNodeRepo));

const extractedCalls = (spy: ReturnType<typeof vi.spyOn>) =>
  spy.mock.calls.filter(([event]) => event === 'intake.extracted').map(([, fields]) => fields as Record<string, unknown>);

describe('TOKEN-1: log intake.extracted', () => {
  afterEach(() => vi.restoreAllMocks());

  it('nhánh AI ghi đúng số token AI trả về', async () => {
    const spy = vi.spyOn(logger, 'info');
    const ai = provider(async () => ({ data: aiJdResponse, audit: { promptTokenCount: 1200, candidatesTokenCount: 300, totalTokenCount: 1500 } }));

    await service(ai, jdRepo()).extractJobRequirementProfile({ userId: 'u1', label: 'JD', rawText: JD_TEXT, sourceFormat: 'PASTED' });

    const calls = extractedCalls(spy);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      extractionKind: 'JD',
      extractionMode: 'AI',
      promptVersion: EXTRACTION_PROMPT_VERSION,
      promptTokens: 1200,
      candidatesTokens: 300,
      totalTokens: 1500,
    });
    expect(calls[0].durationMs).toBeGreaterThanOrEqual(0);
  });

  it('trúng bộ đệm ghi CACHE, 0 token, không gọi AI', async () => {
    const spy = vi.spyOn(logger, 'info');
    const extract = vi.fn();
    const cached = { _id: new mongoose.Types.ObjectId(), extractionMode: 'AI', extractorVersion: EXTRACTOR_VERSION };

    await service(provider(extract), jdRepo(cached)).extractJobRequirementProfile({ userId: 'u1', label: 'JD', rawText: JD_TEXT, sourceFormat: 'PASTED' });

    expect(extract).not.toHaveBeenCalled();
    expect(extractedCalls(spy)).toEqual([expect.objectContaining({ extractionKind: 'JD', extractionMode: 'CACHE', totalTokens: 0 })]);
  });

  it('AI lỗi rơi về LEXICAL ghi LEXICAL, 0 token', async () => {
    const spy = vi.spyOn(logger, 'info');
    const ai = provider(async () => { throw new Error('provider down'); });

    await service(ai, jdRepo()).extractJobRequirementProfile({ userId: 'u1', label: 'JD', rawText: JD_TEXT, sourceFormat: 'PASTED' });

    expect(extractedCalls(spy)).toEqual([expect.objectContaining({ extractionKind: 'JD', extractionMode: 'LEXICAL', totalTokens: 0 })]);
  });

  it('dòng log thật chỉ có trường đã cho phép, không có chữ tài liệu', () => {
    const lines: string[] = [];
    const sink = createLogger((line) => lines.push(line));
    sink.info('intake.extracted', {
      extractionKind: 'CV',
      extractionMode: 'AI',
      promptVersion: EXTRACTION_PROMPT_VERSION,
      promptTokens: 10,
      candidatesTokens: 5,
      totalTokens: 15,
      durationMs: 42,
      // Trường lạ / giá trị sai mẫu phải bị bỏ.
      ...({ text: SECRET, extractionMode: 'AI' } as object),
    });
    const parsed = JSON.parse(lines[0]);
    expect(parsed).toMatchObject({ event: 'intake.extracted', extractionKind: 'CV', extractionMode: 'AI', promptTokens: 10, candidatesTokens: 5, totalTokens: 15, durationMs: 42 });
    expect(lines[0]).not.toContain(SECRET);

    lines.length = 0;
    sink.info('intake.extracted', { extractionKind: 'XX' as never, extractionMode: 'OTHER' as never });
    const rejected = JSON.parse(lines[0]);
    expect(rejected.extractionKind).toBeUndefined();
    expect(rejected.extractionMode).toBeUndefined();
  });
});
