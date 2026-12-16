// Tác dụng: Kiểm thử chuẩn hoá tên kỹ năng (bí danh, gõ sai).
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { normalize, SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ISkillNode } from '../../src/models/skill-node.model';

const id = () => new mongoose.Types.ObjectId();

function fakeNode(code: string, aliases: string[], parentId: mongoose.Types.ObjectId | null = null): ISkillNode {
  return {
    _id: id(),
    code,
    aliases,
    parentId,
    relatedIds: [],
  } as unknown as ISkillNode;
}

function repoWith(nodes: ISkillNode[]): ISkillNodeRepository {
  return {
    findAllActive: async () => nodes,
    findByAliases: async () => nodes,
  } as unknown as ISkillNodeRepository;
}

describe('SkillNormalizer.normalize', () => {
  it('strips Vietnamese diacritics, version suffixes, and punctuation noise', () => {
    expect(normalize('ReactJS 18')).toBe('reactjs');
    expect(normalize('Node.JS')).toBe('node.js');
    expect(normalize('Giao tiếp tốt')).toBe('giao tiep tot');
  });
});

describe('SkillNormalizer.match', () => {
  const react = fakeNode('REACT', ['react', 'reactjs', 'react.js']);
  const java = fakeNode('JAVA', ['java']);
  const javascript = fakeNode('JAVASCRIPT', ['javascript', 'js']);
  const messageQueue = fakeNode('MESSAGE_QUEUE', ['message queue', 'kafka']);

  it('matches the same skillId for common aliases of one skill (EXACT)', async () => {
    const normalizer = new SkillNormalizer(repoWith([react]));
    const a = await normalizer.match('ReactJS 18');
    const b = await normalizer.match('react.js');
    const c = await normalizer.match('REACT');

    expect(a.skillId).toBe(react._id.toString());
    expect(a.matchVia).toBe('EXACT');
    expect(b.skillId).toBe(a.skillId);
    expect(c.skillId).toBe(a.skillId);
  });

    it('does not fuzzy-merge "java" into "javascript"', async () => {
    const normalizer = new SkillNormalizer(repoWith([java, javascript]));
    const javaMatch = await normalizer.match('java');
    expect(javaMatch.skillId).toBe(java._id.toString());
    expect(javaMatch.matchVia).toBe('EXACT');
  });

  it('finds a multi-word phrase embedded in a longer sentence (NGRAM)', async () => {
    const normalizer = new SkillNormalizer(repoWith([messageQueue]));
    const match = await normalizer.match('Đã triển khai hệ thống message queue cho đơn hàng');
    expect(match.skillId).toBe(messageQueue._id.toString());
    expect(match.matchVia).toBe('NGRAM');
  });

  it('returns NONE with null skillId for a term outside the taxonomy', async () => {
    const normalizer = new SkillNormalizer(repoWith([react]));
    const match = await normalizer.match('some-proprietary-internal-tool-xyz');
    expect(match.skillId).toBeNull();
    expect(match.matchVia).toBe('NONE');
  });

  it('caches the alias map and reflects admin edits only after invalidateCache()', async () => {
    const normalizer = new SkillNormalizer(repoWith([react]));
    await normalizer.match('react');
    const before = await normalizer.match('kafka');
    expect(before.skillId).toBeNull();

    normalizer.invalidateCache();
    const freshRepo = repoWith([react, messageQueue]);
    (normalizer as unknown as { skillNodeRepository: ISkillNodeRepository }).skillNodeRepository = freshRepo;
    const after = await normalizer.match('kafka');
    expect(after.skillId).toBe(messageQueue._id.toString());
  });
});

describe('SkillNormalizer.computeStrength', () => {
  it('weighs evidence, mentions, and recency as specified in §8.2', () => {
    const normalizer = new SkillNormalizer(repoWith([]));
    const explicitOnly = normalizer.computeStrength({ usedInWork: false, mentions: 1, yearsUsed: null });
    const inferredRich = normalizer.computeStrength({ usedInWork: true, mentions: 5, yearsUsed: 5 });

    expect(inferredRich).toBeGreaterThan(explicitOnly);
    expect(explicitOnly).toBeGreaterThanOrEqual(0);
    expect(inferredRich).toBeLessThanOrEqual(1);
  });

  it('FITYEARS-1: dùng trong kinh nghiệm/dự án được 1,0, chỉ liệt kê ở mục Kỹ năng được 0,6 (thiết kế §8.2)', () => {
    const normalizer = new SkillNormalizer(repoWith([]));
    const used = normalizer.computeStrength({ usedInWork: true, mentions: 3, yearsUsed: 3 });
    const listed = normalizer.computeStrength({ usedInWork: false, mentions: 3, yearsUsed: 3 });
    expect(used).toBeCloseTo(1, 5);
    expect(listed).toBeCloseTo(0.86, 5);
  });

  it('clamps to [0, 1]', () => {
    const normalizer = new SkillNormalizer(repoWith([]));
    const max = normalizer.computeStrength({ usedInWork: true, mentions: 100, yearsUsed: 100 });
    expect(max).toBeLessThanOrEqual(1);
  });
});
