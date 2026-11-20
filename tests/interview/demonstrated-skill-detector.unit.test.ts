// Tác dụng: Kiểm thử phát hiện kỹ năng thể hiện qua câu trả lời.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { DemonstratedSkillDetector } from '../../src/services/discovery/DemonstratedSkillDetector';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ISkillNode } from '../../src/models/skill-node.model';

const id = () => new mongoose.Types.ObjectId();

function fakeNode(code: string, aliases: string[]): ISkillNode {
  return {
    _id: id(),
    code,
    aliases,
    parentId: null,
    relatedIds: []
  } as unknown as ISkillNode;
}

function repoWith(nodes: ISkillNode[]): ISkillNodeRepository {
  return {
    findAllActive: async () => nodes,
    findByAliases: async () => nodes
  } as unknown as ISkillNodeRepository;
}

describe('DemonstratedSkillDetector.detect', () => {
  const react = fakeNode('REACT', ['react', 'reactjs']);
  const java = fakeNode('JAVA', ['java']);
  const kafka = fakeNode('KAFKA', ['kafka', 'message queue']);

  function detectorWith(nodes: ISkillNode[]): DemonstratedSkillDetector {
    return new DemonstratedSkillDetector(new SkillNormalizer(repoWith(nodes)));
  }

  it('classifies CONFIRMED: declared in CV and actually mentioned in the answer', async () => {
    const detector = detectorWith([react]);
    const results = await detector.detect(
      [react._id.toString()],
      'Tôi đã dùng React để xây dựng giao diện cho dự án.'
    );

    const reactResult = results.find((r) => r.skillId === react._id.toString());
    expect(reactResult?.disposition).toBe('CONFIRMED');
    expect(reactResult?.mentionCount).toBeGreaterThan(0);
  });

  it('classifies INFLATED: declared in CV but never mentioned in the answer', async () => {
    const detector = detectorWith([java, react]);
    const results = await detector.detect(
      [java._id.toString(), react._id.toString()],
      'Tôi đã dùng React để xây dựng giao diện cho dự án.'
    );

    const javaResult = results.find((r) => r.skillId === java._id.toString());
    expect(javaResult?.disposition).toBe('INFLATED');
    expect(javaResult?.mentionCount).toBe(0);
    expect(javaResult?.signal).toBe(0);
  });

  it('classifies HIDDEN: not declared in CV but mentioned in the answer', async () => {
    const detector = detectorWith([react, kafka]);
    const results = await detector.detect(
      [react._id.toString()],
      'Ngoài React, nhóm tôi còn dùng Kafka cho hàng đợi sự kiện.'
    );

    const kafkaResult = results.find((r) => r.skillId === kafka._id.toString());
    expect(kafkaResult?.disposition).toBe('HIDDEN');
    expect(kafkaResult?.mentionCount).toBeGreaterThan(0);
  });

  it('weighs depthWeight by how the skill is described: name-only < usage < trade-off/incident', async () => {
    const detector = detectorWith([react, java, kafka]);

    const nameOnly = await detector.detect([react._id.toString()], 'React là một thư viện.');
    const usage = await detector.detect([java._id.toString()], 'Tôi cấu hình Java cho backend.');
    const deep = await detector.detect([kafka._id.toString()], 'Tôi đã rollback Kafka sau một sự cố.');

    const nameOnlyWeight = nameOnly.find((r) => r.skillId === react._id.toString())?.depthWeight;
    const usageWeight = usage.find((r) => r.skillId === java._id.toString())?.depthWeight;
    const deepWeight = deep.find((r) => r.skillId === kafka._id.toString())?.depthWeight;

    expect(nameOnlyWeight).toBe(0.3);
    expect(usageWeight).toBe(0.7);
    expect(deepWeight).toBe(1);
  });
});
