// Tác dụng: Kiểm thử F-02 trên taxonomy seed thật: từ tiếng Anh thường / tiếng Việt bỏ dấu không bị nhận nhầm thành
//   kỹ năng ("I go to work", "em bị lỗi", "nâng cấp", "pearl", "scrub"), trong khi tên kỹ năng thật vẫn khớp.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { normalize, SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { skillNodes } from '../../src/seeds/skill-node.seed';
import type { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import type { ISkillNode } from '../../src/models/skill-node.model';

// Taxonomy thật, alias chuẩn hoá giống seedSkillNodes.
const nodes = skillNodes.map(
  (node) =>
    ({
      _id: new mongoose.Types.ObjectId(),
      code: node.code,
      aliases: [...new Set(node.aliases.map((a) => normalize(a)).filter(Boolean))],
      parentId: null,
      relatedIds: [],
    }) as unknown as ISkillNode
);
const codeById = new Map(nodes.map((n) => [String(n._id), n.code]));
const repo = { findAllActive: async () => nodes, findByAliases: async () => [] } as unknown as ISkillNodeRepository;
const normalizer = new SkillNormalizer(repo);

async function codeOf(text: string): Promise<string | null> {
  const match = await normalizer.match(text);
  return match.skillId && match.confidence >= 0.6 ? codeById.get(match.skillId) ?? null : null;
}

async function allCodes(text: string): Promise<string[]> {
  return (await normalizer.findAllExact(text)).map((id) => codeById.get(id)!).sort();
}

// Cụm KHÔNG nói về kỹ năng nào (báo cáo kiểm thử 26/11 mục 4.1 + các từ tiếng Việt bỏ dấu hay gặp).
const NOT_A_SKILL = [
  'I go to work by bus',
  'let it go',
  'Em go to the office, rest a bit',
  'each node in the tree',
  'the root node has two children',
  'express my opinion',
  'I want to express ideas clearly',
  'spring semester',
  'spring planning',
  'swift delivery',
  'a swift response',
  'take a rest',
  'oracle of delphi',
  'the next step',
  'a solid plan',
  'the rails of the train',
  'rust on the old car',
  'pearl necklace',
  'scrub the floor',
  // Fuzzy Levenshtein ≤ 2 với alias ngắn: "pearl" → PERL (perl5), "scrub" → SCRUM.
  'pearl',
  'scrub',
  'em bị lỗi khi chạy chương trình',
  'nâng cấp hệ thống',
  'cấp quyền cho người dùng',
  'lựa chọn phương án tốt nhất',
  'em gõ code nhanh',
];

// Cụm có kỹ năng thật → mã kỹ năng mong đợi.
const IS_A_SKILL: [string, string][] = [
  ['Go', 'GOLANG'],
  ['Golang', 'GOLANG'],
  ['Experience with Go', 'GOLANG'],
  ['backend services written in Go', 'GOLANG'],
  ['Node.js', 'NODEJS'],
  ['Node', 'NODEJS'],
  ['node server chạy trên npm', 'NODEJS'],
  ['REST', 'REST_API'],
  ['REST API', 'REST_API'],
  ['thiết kế rest endpoints', 'REST_API'],
  ['Express.js', 'EXPRESS'],
  ['express middleware', 'EXPRESS'],
  ['Spring Boot', 'SPRING_BOOT'],
  ['Spring', 'SPRING_BOOT'],
  ['Swift cho ios', 'SWIFT'],
  ['Oracle database', 'ORACLE_DB'],
  ['Next.js', 'NEXTJS'],
  ['jest mocks', 'JEST'],
  ['SOLID principles', 'SOLID'],
  ['nguyên tắc solid', 'SOLID'],
  ['CAP theorem', 'CAP_THEOREM'],
  ['định lý CAP', 'CAP_THEOREM'],
  ['Power BI dashboard', 'BUSINESS_INTELLIGENCE'],
  ['Lua scripting', 'LUA'],
  ['ngôn ngữ lập trình Rust', 'RUST'],
  ['Docker', 'DOCKER'],
  ['React', 'REACT'],
  ['kubernets', 'KUBERNETES'],
  ['javascrip', 'JAVASCRIPT'],
  ['postgress', 'POSTGRESQL'],
];

describe('F-02 SkillNormalizer.match không nhận nhầm từ thường thành kỹ năng', () => {
  it.each(NOT_A_SKILL)('"%s" → không có kỹ năng', async (text) => {
    expect(await codeOf(text)).toBeNull();
  });

  it.each(IS_A_SKILL)('"%s" → %s', async (text, code) => {
    expect(await codeOf(text)).toBe(code);
  });
});

describe('F-02 SkillNormalizer.findAllExact', () => {
  it('danh sách kỹ năng trong CV: alias mơ hồ đứng một mình trong mục vẫn được tính', async () => {
    expect(await allCodes('Languages: Go, Python, Java\nFrameworks: Spring, Express')).toEqual(
      ['EXPRESS', 'GOLANG', 'JAVA', 'PYTHON', 'SPRING_BOOT'].sort()
    );
  });

  it('câu văn: không nhận "go", "bị", "cấp", "express" thường; vẫn nhận kỹ năng thật bên cạnh', async () => {
    expect(await allCodes('I go to the office and express ideas, then use React for the UI.')).toEqual(['REACT']);
    expect(await allCodes('Em bị lỗi khi nâng cấp Docker lên bản mới.')).toEqual(['DOCKER']);
  });

  it('câu văn có ngữ cảnh: "built REST APIs with Node and Express" → cả ba kỹ năng', async () => {
    expect(await allCodes('Built REST APIs with Node and Express middleware.')).toEqual(['EXPRESS', 'NODEJS', 'REST_API'].sort());
  });
});
