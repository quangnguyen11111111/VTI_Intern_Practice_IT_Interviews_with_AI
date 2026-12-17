// Tác dụng: Kiểm thử trích gợi ý phỏng vấn từ JD/CV.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { validateCvExtraction, validateJdExtraction } from '../../src/services/ai/extraction-prompt';
import { DocumentExtractionService, EXTRACTOR_VERSION } from '../../src/services/intake/DocumentExtractionService';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { CvGroundedQuestionBuilder } from '../../src/services/selection/CvGroundedQuestionBuilder';
import { buildInterviewBriefing } from '../../src/services/selection/QuestionSelectionService';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { IAiProvider } from '../../src/domain/interview/types';
import { ISkillNode } from '../../src/models/skill-node.model';

// Shape a real Gemini response takes when it follows CV_EXTRACTION_SYSTEM, including the small
// deviations LLMs make (lowercase enums, extra keys inside items, one malformed item).
const aiCvResponse = {
  totalYears: 4,
  skills: [
    { skillCode: 'NODEJS', evidence: 'explicit', source: 'skill_section', yearsUsed: 4, lastUsedYear: 2026, mentions: 3, confidence: 0.9 },
    { skillCode: 'MONGODB', evidence: 'INFERRED', source: 'PROJECT', yearsUsed: null, lastUsedYear: null, mentions: 1 },
    { evidence: 'EXPLICIT' },
  ],
  experiences: [{ title: 'Backend Developer', fromYear: 2022, toYear: null, skillCodes: ['NODEJS'], hasQuantifiedImpact: true }],
  projects: [{ title: 'Ví điện tử', summary: 'Xây dựng dịch vụ thanh toán', skillCodes: ['NODEJS', 'MONGODB'], role: 'Backend' }],
  educations: [{ degree: 'Kỹ sư', field: 'CNTT', graduationYear: 2021 }],
  certifications: [],
  unmappedTerms: ['RabbitMQ'],
  interviewInsights: {
    currentTitle: 'Backend Developer',
    seniority: 'middle',
    summary: 'Backend Node.js 4 năm, mạnh về thanh toán.',
    primaryDomain: 'Backend',
    techStack: { languages: ['TypeScript'], frameworks: ['NestJS'], databases: ['MongoDB'], cloudDevops: ['Docker'], tools: [], others: [] },
    businessDomains: ['fintech'],
    keyAchievements: ['Giảm 40% độ trễ API thanh toán'],
    projectHighlights: [
      { name: 'Ví điện tử', role: 'Backend', teamSize: 8, technologies: ['Node.js', 'RabbitMQ'], responsibilities: 'Thiết kế API', challenges: 'Xử lý giao dịch trùng lặp khi retry' },
    ],
    strengths: ['Tối ưu hiệu năng'],
    gapsToVerify: ['Chưa rõ kinh nghiệm thực tế với Kubernetes'],
    languages: [{ language: 'Tiếng Anh', level: 'TOEIC 750' }],
    softSkills: ['Làm việc nhóm'],
    interviewFocusAreas: [{ topic: 'Idempotency trong thanh toán', reason: 'Dự án chính', priority: 'high' }],
  },
};

const aiJdResponse = {
  domain: 'fintech',
  employmentType: 'full-time',
  location: 'Hà Nội',
  requirements: [
    { rawLabel: 'Tối thiểu 3 năm Node.js', skillCodes: ['NODEJS'], necessity: 'must', minYears: 3, category: 'tech' },
    { rawLabel: 'Tiếng Anh đọc hiểu', skillCodes: [], necessity: 'NICE', minYears: null, category: 'LANGUAGE' },
  ],
  responsibilities: ['Phát triển API'],
  benefits: ['Lương tháng 13'],
  unmappedTerms: [],
  interviewInsights: {
    jobTitle: 'Senior Backend Engineer',
    seniority: 'SENIOR',
    minYearsOverall: 3,
    workMode: 'hybrid',
    summary: 'Xây dựng nền tảng thanh toán.',
    techStack: { languages: ['TypeScript'], frameworks: [], databases: ['PostgreSQL'], cloudDevops: ['AWS'], tools: [], others: [] },
    mustHaveSkills: ['Node.js', 'PostgreSQL'],
    niceToHaveSkills: ['Kafka'],
    softSkills: [],
    languageRequirements: ['Tiếng Anh đọc hiểu tài liệu'],
    domainKnowledge: ['Thanh toán điện tử'],
    interviewFocusAreas: [{ topic: 'Thiết kế hệ thống chịu tải cao', reason: 'Lưu lượng lớn', priority: 'HIGH' }],
  },
};

describe('AI extraction schema accepts the interview insights block the prompt asks for', () => {
  it('validates a realistic CV response instead of throwing (which used to force LEXICAL mode)', () => {
    const data = validateCvExtraction(aiCvResponse);
    expect(data.skills.map((s) => s.skillCode)).toEqual(['NODEJS', 'MONGODB']);
    expect(data.skills[0]).toMatchObject({ evidence: 'EXPLICIT', source: 'SKILL_SECTION' });
    expect(data.interviewInsights?.seniority).toBe('MIDDLE');
    expect(data.interviewInsights?.projectHighlights[0]).toMatchObject({ name: 'Ví điện tử', teamSize: 8 });
    expect(data.interviewInsights?.interviewFocusAreas[0].priority).toBe('HIGH');
  });

  it('validates a realistic JD response with normalised enums and insights', () => {
    const data = validateJdExtraction(aiJdResponse);
    expect(data.requirements[0]).toMatchObject({ necessity: 'MUST', category: 'TECH', minYears: 3 });
    expect(data.interviewInsights).toMatchObject({ jobTitle: 'Senior Backend Engineer', workMode: 'HYBRID' });
  });

  it('keeps the original experience bullets (EXTRACT-v5), masks contact data and caps them at 8', () => {
    const lines = Array.from({ length: 10 }, (_, i) => `Viết API thanh toán ${i + 1}`);
    const data = validateCvExtraction({
      ...aiCvResponse,
      experiences: [
        { ...aiCvResponse.experiences[0], bullets: ['Giảm 40% độ trễ API, liên hệ a.b@example.com', '', 42, ...lines] },
        { title: 'Intern', fromYear: 2021, toYear: 2021, skillCodes: [], hasQuantifiedImpact: false },
      ],
    });
    expect(data.experiences[0].bullets).toHaveLength(8);
    expect(data.experiences[0].bullets[0]).toBe('Giảm 40% độ trễ API, liên hệ [REDACTED]');
    // Bản trả lời cũ / thiếu trường: không lỗi, coi như không có gạch đầu dòng.
    expect(data.experiences[1].bullets).toEqual([]);
  });

  it('still rejects unknown top-level keys', () => {
    expect(() => validateCvExtraction({ ...aiCvResponse, score: 100 })).toThrowError('AI output is invalid');
  });
});

describe('DocumentExtractionService persists insights and refreshes stale LEXICAL caches', () => {
  const nodes = ['NODEJS', 'MONGODB'].map(
    (code) => ({ _id: new mongoose.Types.ObjectId(), code, aliases: [code.toLowerCase()], parentId: null, relatedIds: [] }) as unknown as ISkillNode
  );
  const skillNodeRepo = { findAllActive: async () => nodes, findByAliases: async () => nodes } as unknown as ISkillNodeRepository;
  const provider: IAiProvider = {
    generateQuestions: async () => { throw new Error('unused'); },
    evaluateAnswers: async () => { throw new Error('unused'); },
    extractDocument: async (kind) => ({
      data: kind === 'CV' ? aiCvResponse : aiJdResponse,
      audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
    }),
  };
  const CV_TEXT = 'Kinh nghiệm\nBackend Developer 2022 - nay, Node.js MongoDB.\nKỹ năng\nNode.js, MongoDB\nHọc vấn\nĐại học CNTT 2021\n'.repeat(4);

  it('re-extracts a cached LEXICAL profile and updates it in place with interviewInsights', async () => {
    const cachedId = new mongoose.Types.ObjectId();
    let updatedWith: any = null;
    const repo: Partial<ICandidateProfileRepository> = {
      findByUserAndHash: async () => ({ _id: cachedId, extractionMode: 'LEXICAL', extractorVersion: 'EXTRACT-v1' }) as any,
      update: async (_id, data) => { updatedWith = data; return data as any; },
      create: async () => { throw new Error('must update the cached document, not insert a duplicate'); },
    };
    const service = new DocumentExtractionService(provider, skillNodeRepo, repo as ICandidateProfileRepository, {} as IJobRequirementProfileRepository, new SkillNormalizer(skillNodeRepo));

    const profile = await service.extractCandidateProfile({ userId: 'u1', label: 'CV', rawText: CV_TEXT, sourceFormat: 'PASTED' });

    expect(profile.extractionMode).toBe('AI');
    expect(updatedWith.extractorVersion).toBe(EXTRACTOR_VERSION);
    expect(updatedWith.interviewInsights.gapsToVerify).toContain('Chưa rõ kinh nghiệm thực tế với Kubernetes');
    expect(updatedWith.skills).toHaveLength(2);
  });

  it('reuses a cached profile from the current AI extractor without calling the provider', async () => {
    const cached = { _id: new mongoose.Types.ObjectId(), extractionMode: 'AI', extractorVersion: EXTRACTOR_VERSION } as any;
    const repo: Partial<IJobRequirementProfileRepository> = { findByUserAndHash: async () => cached };
    const failing: IAiProvider = { ...provider, extractDocument: async () => { throw new Error('must not be called'); } };
    const service = new DocumentExtractionService(failing, skillNodeRepo, {} as ICandidateProfileRepository, repo as IJobRequirementProfileRepository, new SkillNormalizer(skillNodeRepo));

    expect(await service.extractJobRequirementProfile({ userId: 'u1', label: 'JD', rawText: 'Mô tả công việc\nBackend developer cho sản phẩm SaaS.\nYêu cầu\nNode.js required, at least 2 years.\nQuyền lợi\nLương tháng 13, bảo hiểm sức khoẻ.', sourceFormat: 'PASTED' })).toBe(cached);
  });
});

describe('interview questions are grounded in the extracted insights', () => {
  const cvInsights = validateCvExtraction(aiCvResponse).interviewInsights!;
  const jdInsights = validateJdExtraction(aiJdResponse).interviewInsights!;

  it('CvGroundedQuestionBuilder asks about project challenges, JD focus areas and CV gaps first', () => {
    const builder = new CvGroundedQuestionBuilder();
    const sources = builder.listSources({
      projects: [],
      experiences: [],
      insights: {
        projectHighlights: cvInsights.projectHighlights,
        focusAreas: jdInsights.interviewFocusAreas.map((f) => ({ topic: f.topic, priority: f.priority, origin: 'JD' as const })),
        gapsToVerify: cvInsights.gapsToVerify,
      },
    });
    const questions = builder.build(sources, 3, 3, new Map(), 1);

    expect(questions).toHaveLength(3);
    expect(questions[0].content.vi).toContain('Xử lý giao dịch trùng lặp khi retry');
    expect(questions[0].content.vi).toContain('Node.js');
    expect(questions[1].content.vi).toContain('Thiết kế hệ thống chịu tải cao');
    expect(questions[1].provenance.source).toBe('PROBE_GAP');
    expect(questions[2].content.vi).toContain('Kubernetes');
    expect(questions[2].type).toBe('DISCOVERY');
  });

  it('buildInterviewBriefing summarises JD + CV insights for the AI question generator', () => {
    const briefing = buildInterviewBriefing(cvInsights, jdInsights)!;
    expect(briefing).toContain('Senior Backend Engineer');
    expect(briefing).toContain('Bắt buộc: Node.js; PostgreSQL');
    expect(briefing).toContain('thách thức: Xử lý giao dịch trùng lặp khi retry');
    expect(buildInterviewBriefing(null, null)).toBeNull();
  });
});

describe('CvSanitizer keeps CVs whose PDF text came out on a single line', () => {
  it('redacts only the contact spans instead of wiping the whole document', async () => {
    const { CvSanitizer } = await import('../../src/services/intake/CvSanitizer');
    const oneLine =
      'Trần Minh Khoa – Backend Developer Email: khoa@example.com | SĐT : 0901 234 567 | Địa chỉ: 12 Láng Hạ, Hà Nội | ' +
      'Kinh nghiệm làm việc Backend Developer tại SmartPay 2022 – nay, phát triển microservice Java Spring Boot, Kafka, PostgreSQL. ' +
      'Kỹ năng Java, Spring Boot, Redis.';
    const { text } = new CvSanitizer().sanitize(oneLine);
    expect(text).toContain('Kinh nghiệm làm việc Backend Developer');
    expect(text).not.toContain('khoa@example.com');
    expect(text).not.toContain('0901 234 567');
    expect(text).not.toContain('12 Láng Hạ');
  });
});
