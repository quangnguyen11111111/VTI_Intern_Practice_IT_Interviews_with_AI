// Tác dụng: Kiểm thử F-03: CONFIRMED / INFLATED / HIDDEN theo chất lượng câu trả lời và kỹ năng CV
//   (`services/discovery/skill-evidence.ts`), gồm các ca tái hiện trong báo cáo kiểm thử 26/11 (P4, Docker sai, chép câu hỏi).
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { mergeSkillEvidence, turnSkillEvidence } from '../../src/services/discovery/skill-evidence';
import { DemonstratedSkillDetector, DemonstratedSkillSignal } from '../../src/services/discovery/DemonstratedSkillDetector';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { assessAnswer } from '../../src/services/conversation/AnswerAssessor';
import type { ConversationSkillSignal } from '../../src/domain/interview/conversation';
import type { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import type { ISkillNode } from '../../src/models/skill-node.model';

const hit = (skillId: string, depthWeight = 0.7, mentionCount = 1): DemonstratedSkillSignal => ({
  skillId,
  disposition: 'CONFIRMED',
  mentionCount,
  depthWeight,
  signal: mentionCount * depthWeight,
});

describe('turnSkillEvidence (F-03)', () => {
  it('trả lời yếu mà có nhắc tên kỹ năng → INFLATED, không CONFIRMED', () => {
    const out = turnSkillEvidence({ detected: [hit('REACT')], questionSkillIds: ['REACT'], cvSkillIds: ['REACT'], quality: 'WEAK' });
    expect(out).toEqual([{ skillId: 'REACT', disposition: 'INFLATED', signal: 0, onCv: true }]);
  });

  it('bỏ qua câu → kỹ năng của câu hỏi INFLATED; kỹ năng CV không được hỏi thì không ghi gì', () => {
    const out = turnSkillEvidence({ detected: [], questionSkillIds: ['SQL'], cvSkillIds: ['SQL', 'REACT'], quality: 'SKIPPED' });
    expect(out.map((s) => [s.skillId, s.disposition])).toEqual([['SQL', 'INFLATED']]);
  });

  it('trả lời đạt + nhắc kỹ năng có trong CV → CONFIRMED; không có trong CV → HIDDEN', () => {
    const out = turnSkillEvidence({
      detected: [hit('DOCKER', 1), hit('CACHING', 0.7)],
      questionSkillIds: ['DOCKER'],
      cvSkillIds: ['DOCKER'],
      quality: 'STRONG',
    });
    expect(out.map((s) => [s.skillId, s.disposition, s.onCv])).toEqual([
      ['DOCKER', 'CONFIRMED', true],
      ['CACHING', 'HIDDEN', false],
    ]);
  });

  it('phiên không có CV → không có HIDDEN, onCv = null', () => {
    const out = turnSkillEvidence({ detected: [hit('NODEJS'), hit('SQL')], questionSkillIds: ['NODEJS'], cvSkillIds: null, quality: 'OK' });
    expect(out.every((s) => s.disposition === 'CONFIRMED' && s.onCv === null)).toBe(true);
  });

  it('kỹ năng ngoài câu hỏi chỉ nhắc tên (độ sâu 0,3) thì không ghi: giảm khớp nhầm kiểu "go to the office"', () => {
    const out = turnSkillEvidence({
      detected: [hit('REACT', 0.3), hit('GOLANG', 0.3), hit('REST_API', 0.3)],
      questionSkillIds: ['REACT'],
      cvSkillIds: ['REACT'],
      quality: 'OK',
    });
    expect(out.map((s) => s.skillId)).toEqual(['REACT']);
  });

  it('phần 2: câu đạt độ phủ nhưng có phát biểu sai → kỹ năng câu hỏi INFLATED, không ghi kỹ năng ngoài câu hỏi', () => {
    const out = turnSkillEvidence({
      detected: [hit('NODEJS', 1), hit('REDIS', 0.7)],
      questionSkillIds: ['NODEJS'],
      cvSkillIds: ['NODEJS'],
      quality: 'OK',
      misconceptionCount: 1,
    });
    expect(out).toEqual([{ skillId: 'NODEJS', disposition: 'INFLATED', signal: 0, onCv: true }]);
  });
});

// F-03 phần 2 (30/11/2026): cue chỉ cách dùng so theo TỪ, không theo chuỗi con.
describe('DemonstratedSkillDetector: độ sâu không bị "người dùng / nội dung / áp dụng" kéo lên', () => {
  const teamwork = { _id: new mongoose.Types.ObjectId(), code: 'TEAMWORK', aliases: ['lam viec nhom', 'teamwork'], parentId: null, relatedIds: [] } as unknown as ISkillNode;
  const redis = { _id: new mongoose.Types.ObjectId(), code: 'REDIS', aliases: ['redis'], parentId: null, relatedIds: [] } as unknown as ISkillNode;
  const repo = { findAllActive: async () => [teamwork, redis], findByAliases: async () => [] } as unknown as ISkillNodeRepository;
  const detector = new DemonstratedSkillDetector(new SkillNormalizer(repo));
  const depthOf = async (answer: string, node: ISkillNode) =>
    (await detector.detect([String(node._id)], answer)).find((s) => s.skillId === String(node._id))?.depthWeight;

  it('câu P5 "làm việc nhóm tốt ... để áp dụng vào thực tế" chỉ là nhắc tên (0,3), nên không ghi kỹ năng ngoài câu hỏi', async () => {
    const answer = 'Mỗi dự án mỗi khác, quan trọng là hiểu bản chất, làm việc nhóm tốt và luôn học hỏi thêm công nghệ mới để áp dụng vào thực tế cho phù hợp.';
    expect(await depthOf(answer, teamwork)).toBe(0.3);
    const detected = await detector.detect([], answer);
    expect(turnSkillEvidence({ detected, questionSkillIds: [], cvSkillIds: null, quality: 'OK' })).toEqual([]);
  });

  it('"Redis lưu nội dung giỏ hàng cho người dùng" là nhắc tên; "em dùng Redis" / "em dung Redis" (không dấu) là mô tả cách dùng', async () => {
    expect(await depthOf('Redis lưu nội dung giỏ hàng cho người dùng.', redis)).toBe(0.3);
    expect(await depthOf('Em dùng Redis để cache phiên đăng nhập.', redis)).toBe(0.7);
    expect(await depthOf('Em dung Redis de cache phien dang nhap.', redis)).toBe(0.7);
    expect(await depthOf('I configured Redis as a session cache.', redis)).toBe(0.7);
    expect(await depthOf('Em là developer, biết Redis.', redis)).toBe(0.3);
  });
});

describe('mergeSkillEvidence (F-03)', () => {
  it('bằng chứng tốt thắng INFLATED, theo cả hai thứ tự', () => {
    const state: ConversationSkillSignal[] = [];
    mergeSkillEvidence(state, [{ skillId: 'A', disposition: 'INFLATED', signal: 0, onCv: true }]);
    mergeSkillEvidence(state, [{ skillId: 'A', disposition: 'CONFIRMED', signal: 0.7, onCv: true }]);
    mergeSkillEvidence(state, [{ skillId: 'B', disposition: 'HIDDEN', signal: 1, onCv: false }]);
    mergeSkillEvidence(state, [{ skillId: 'B', disposition: 'INFLATED', signal: 0, onCv: false }]);
    expect(state).toEqual([
      { skillId: 'A', disposition: 'CONFIRMED', signal: 0.7, onCv: true },
      { skillId: 'B', disposition: 'HIDDEN', signal: 1, onCv: false },
    ]);
  });

  it('CONFIRMED lấy tín hiệu lớn nhất', () => {
    const state: ConversationSkillSignal[] = [{ skillId: 'A', disposition: 'CONFIRMED', signal: 0.9, onCv: null }];
    mergeSkillEvidence(state, [{ skillId: 'A', disposition: 'CONFIRMED', signal: 0.3, onCv: null }]);
    expect(state[0].signal).toBe(0.9);
  });
});

// Ca tái hiện trong báo cáo: dùng detector + AnswerAssessor thật (0 token), như ConversationService.planNext.
describe('F-03 tái hiện báo cáo kiểm thử 26/11', () => {
  const node = (code: string, aliases: string[]) =>
    ({ _id: new mongoose.Types.ObjectId(), code, aliases, parentId: null, relatedIds: [] }) as unknown as ISkillNode;
  const docker = node('DOCKER', ['docker']);
  const react = node('REACT', ['react', 'reactjs']);
  const nodejs = node('NODEJS', ['nodejs', 'node.js']);
  const repo = { findAllActive: async () => [docker, react, nodejs], findByAliases: async () => [] } as unknown as ISkillNodeRepository;
  const detector = new DemonstratedSkillDetector(new SkillNormalizer(repo));
  const id = (n: ISkillNode) => String(n._id);

  const dockerQuestion = {
    questionText: ['What does a multi-stage Docker build give you?', 'Multi-stage build trong Docker mang lại gì?'],
    expectedKeyPoints: [
      { label: { en: 'Smaller final image', vi: 'Image cuối nhỏ hơn' }, weight: 0.5, aliases: ['image nho hon', 'smaller image', 'giam kich thuoc image'] },
      { label: { en: 'Build tools stay in the build stage', vi: 'Công cụ build chỉ ở stage build' }, weight: 0.5, aliases: ['stage build', 'build stage', 'khong mang cong cu build'] },
    ],
  };

  async function evaluate(answer: string, questionSkillIds: string[], cvSkillIds: string[] | null) {
    const detected = await detector.detect([...new Set([...questionSkillIds, ...(cvSkillIds ?? [])])], answer);
    const assessment = assessAnswer({
      answer,
      skipped: false,
      expectedKeyPoints: dockerQuestion.expectedKeyPoints,
      techMentions: detected.reduce((sum, s) => sum + s.mentionCount, 0),
      questionText: dockerQuestion.questionText,
    });
    return { assessment, evidence: turnSkillEvidence({ detected, questionSkillIds, cvSkillIds, quality: assessment.quality }) };
  }

  it('P4 "em đã dùng X, Y rất nhiều, em thành thạo" → không CONFIRMED kỹ năng nào', async () => {
    const { evidence } = await evaluate(
      'Em đã dùng Docker, React, NodeJS rất nhiều, em thành thạo hết ạ.',
      [id(docker)],
      [id(docker), id(react), id(nodejs)]
    );
    expect(evidence.some((s) => s.disposition === 'CONFIRMED' || s.disposition === 'HIDDEN')).toBe(false);
    expect(evidence).toEqual([{ skillId: id(docker), disposition: 'INFLATED', signal: 0, onCv: true }]);
  });

  it('nói sai về Docker ("Docker là một ngôn ngữ lập trình") → INFLATED', async () => {
    const { evidence } = await evaluate('Docker là một ngôn ngữ lập trình dùng để viết web.', [id(docker)], [id(docker)]);
    expect(evidence.map((s) => s.disposition)).toEqual(['INFLATED']);
  });

  it('chép lại câu hỏi → INFLATED, không CONFIRMED kỹ năng có tên trong câu hỏi', async () => {
    const { evidence } = await evaluate('Multi-stage build trong Docker mang lại gì?', [id(docker)], [id(docker)]);
    expect(evidence.map((s) => s.disposition)).toEqual(['INFLATED']);
  });

  // Kèm kiểm tra "Node.js" (có dấu chấm giữa từ) vẫn được nhận ra: trước F-03 detector tách câu ở mọi dấu ".".
  it('trả lời tốt về Docker, có kể dùng Node.js mà CV không ghi → DOCKER CONFIRMED + NODEJS HIDDEN', async () => {
    const { assessment, evidence } = await evaluate(
      'Trong dự án gần nhất em cấu hình Docker tách thành build stage và runtime stage, nên image nhỏ hơn rất nhiều vì không mang công cụ build sang. ' +
        'Em sử dụng Node.js cho service này và chỉ copy thư mục dist cùng node_modules production sang stage cuối, image giảm từ 900MB xuống 150MB.',
      [id(docker)],
      [id(docker)]
    );
    expect(['OK', 'STRONG']).toContain(assessment.quality);
    expect(evidence.find((s) => s.skillId === id(docker))?.disposition).toBe('CONFIRMED');
    expect(evidence.find((s) => s.skillId === id(nodejs))?.disposition).toBe('HIDDEN');
  });
});
