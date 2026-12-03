// Tác dụng: Kiểm thử F-17.2: tên / mã kỹ năng AI trả không trùng mã trong cây ("Kafka", "RABBITMQ") được khớp đúng
//   alias sang kỹ năng có sẵn (MESSAGE_QUEUE) ở cả CV lẫn JD; nguồn lấy theo mục CV; tên không có trong chữ CV hay chỉ
//   gần giống thì không bị gán.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { DocumentExtractionService } from '../../src/services/intake/DocumentExtractionService';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { IAiProvider } from '../../src/domain/interview/types';
import { ISkillNode } from '../../src/models/skill-node.model';

const node = (code: string, aliases: string[]) =>
  ({ _id: new mongoose.Types.ObjectId(), code, aliases, parentId: null, relatedIds: [] }) as unknown as ISkillNode;
const java = node('JAVA', ['java']);
const mq = node('MESSAGE_QUEUE', ['message queue', 'kafka', 'rabbitmq']);
const docker = node('DOCKER', ['docker']);
const redis = node('REDIS', ['redis']);
const nodes = [java, mq, docker, redis];
const skillNodeRepo = { findAllActive: async () => nodes, findByAliases: async () => nodes } as unknown as ISkillNodeRepository;
const idOf = (n: ISkillNode) => String(n._id);

const providerReturning = (data: unknown): IAiProvider => ({
  generateQuestions: async () => { throw new Error('unused'); },
  evaluateAnswers: async () => { throw new Error('unused'); },
  extractDocument: async () => ({ data, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } }),
});

describe('F-17.2: CV, tên kỹ năng AI để ở unmappedTerms / mã lạ', () => {
  const CV_TEXT = `Nguyễn Văn B - Backend Engineer

Kinh nghiệm làm việc
Backend Engineer tại Công ty X (2020 - nay). Xây dựng dịch vụ thanh toán bằng Java, xử lý giao dịch bất đồng bộ qua Kafka.
Thiết kế lại luồng đối soát cuối ngày, giảm thời gian chạy từ 40 phút xuống 8 phút cho toàn bộ hệ thống ngân hàng đối tác.

Kỹ năng
Java, Kafka, Docker

Học vấn
Đại học Bách khoa, tốt nghiệp 2019.`;

  const aiCv = {
    totalYears: 6,
    skills: [
      { skillCode: 'JAVA', evidence: 'EXPLICIT', source: 'EXPERIENCE', yearsUsed: 6, lastUsedYear: 2026, mentions: 2 },
      // Mã lạ AI tự đặt, là alias của một kỹ năng có sẵn.
      { skillCode: 'DOCKER_CONTAINERS', evidence: 'EXPLICIT', source: 'SKILL_SECTION', yearsUsed: null, lastUsedYear: null, mentions: 1 },
      { skillCode: 'Docker', evidence: 'EXPLICIT', source: 'SKILL_SECTION', yearsUsed: null, lastUsedYear: null, mentions: 1 },
    ],
    experiences: [{ title: 'Backend Engineer', fromYear: 2020, toYear: null, skillCodes: ['JAVA', 'Kafka'], hasQuantifiedImpact: false }],
    projects: [],
    educations: [{ degree: 'Kỹ sư', field: 'CNTT', graduationYear: 2019 }],
    certifications: [],
    // Đúng như Gemini trả trong lần chạy thật FC11 / FC10: tên gốc, không phải mã.
    unmappedTerms: ['Kafka', 'Redis', 'Retry', 'Dead-letter queue'],
  };

  const run = async () => {
    let created: any = null;
    const repo: Partial<ICandidateProfileRepository> = {
      findByUserAndHash: async () => null,
      create: async (data) => { created = data; return data as any; },
    };
    const service = new DocumentExtractionService(
      providerReturning(aiCv), skillNodeRepo, repo as ICandidateProfileRepository,
      {} as IJobRequirementProfileRepository, new SkillNormalizer(skillNodeRepo)
    );
    await service.extractCandidateProfile({ userId: 'u1', label: 'CV', rawText: CV_TEXT, sourceFormat: 'PASTED' });
    return created;
  };

  it('"Kafka" ở unmappedTerms thành kỹ năng MESSAGE_QUEUE, nguồn EXPERIENCE (có trong câu kinh nghiệm)', async () => {
    const created = await run();
    const skill = created.skills.find((s: any) => String(s.skillId) === idOf(mq));
    expect(skill).toMatchObject({ evidence: 'EXPLICIT', source: 'EXPERIENCE', textVerified: true, listedInSkillsSection: true });
    expect(created.unmappedTerms).not.toContain('Kafka');
  });

  it('skillCodes của kinh nghiệm ghi bằng tên cũng được đổi sang skillId', async () => {
    const created = await run();
    expect(created.experiences[0].skillIds.map(String).sort()).toEqual([idOf(java), idOf(mq)].sort());
  });

  it('mã "Docker" (alias) được nhận, trùng kỹ năng thì giữ một; mã lạ không khớp đúng alias vẫn vào unmappedTerms', async () => {
    const created = await run();
    expect(created.skills.filter((s: any) => String(s.skillId) === idOf(docker))).toHaveLength(1);
    expect(created.unmappedTerms).toContain('DOCKER_CONTAINERS');
  });

  it('tên khớp alias nhưng không có trong chữ CV (Redis) không được thêm; tên không phải alias giữ ở unmappedTerms', async () => {
    const created = await run();
    expect(created.skills.some((s: any) => String(s.skillId) === idOf(redis))).toBe(false);
    expect(created.unmappedTerms).not.toContain('Redis');
    expect(created.unmappedTerms).toEqual(expect.arrayContaining(['Retry', 'Dead-letter queue']));
  });
});

describe('F-17.2: JD, yêu cầu nhắc tên kỹ năng mà AI để trống mã', () => {
  const JD_TEXT = `Vị trí: Senior Backend Engineer (Java)

Yêu cầu bắt buộc:
- Tối thiểu 5 năm kinh nghiệm Java.
- Kinh nghiệm Kafka hoặc RabbitMQ.
- Kinh nghiệm Docker.`;

  const aiJd = {
    domain: null,
    employmentType: null,
    location: null,
    requirements: [
      { rawLabel: 'Tối thiểu 5 năm kinh nghiệm Java', skillCodes: ['JAVA'], necessity: 'MUST', minYears: 5, category: 'TECH' },
      { rawLabel: 'Kinh nghiệm Kafka hoặc RabbitMQ', skillCodes: [], necessity: 'MUST', minYears: null, category: 'TECH' },
      { rawLabel: 'Kinh nghiệm Docker', skillCodes: ['docker'], necessity: 'MUST', minYears: null, category: 'TECH' },
    ],
    responsibilities: [],
    benefits: [],
    unmappedTerms: ['Kafka', 'RabbitMQ'],
  };

  it('yêu cầu "Kafka hoặc RabbitMQ" được gắn MESSAGE_QUEUE (một lần), mã viết thường "docker" được nhận', async () => {
    let created: any = null;
    const repo: Partial<IJobRequirementProfileRepository> = {
      findByUserAndHash: async () => null,
      create: async (data) => { created = data; return data as any; },
    };
    const service = new DocumentExtractionService(
      providerReturning(aiJd), skillNodeRepo, {} as ICandidateProfileRepository,
      repo as IJobRequirementProfileRepository, new SkillNormalizer(skillNodeRepo)
    );
    await service.extractJobRequirementProfile({ userId: 'u1', label: 'JD', rawText: JD_TEXT, sourceFormat: 'PASTED' });
    expect(created.requirements[1].skillIds.map(String)).toEqual([idOf(mq)]);
    expect(created.requirements[2].skillIds.map(String)).toEqual([idOf(docker)]);
    expect(created.unmappedTerms).toEqual([]);
  });
});
