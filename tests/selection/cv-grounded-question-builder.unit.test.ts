// Tác dụng: Kiểm thử tạo câu hỏi từ CV khi không có AI.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { CvGroundedQuestionBuilder } from '../../src/services/selection/CvGroundedQuestionBuilder';

describe('CvGroundedQuestionBuilder', () => {
  const builder = new CvGroundedQuestionBuilder();

  const cv = {
    projects: [
      { title: 'Payment Gateway', summary: 'Built a payment gateway', skillIds: ['skill-node'] },
      { title: 'No Skills Project', summary: 'Nothing tagged', skillIds: [] },
    ],
    experiences: [{ title: 'Acme Corp', company: 'Acme Corp', skillIds: ['skill-sql'] }],
  };

  it('listSources only keeps projects/experiences that have both a title and at least one skillId', () => {
    const sources = builder.listSources(cv);
    expect(sources).toHaveLength(2);
    expect(sources.some((s) => s.title === 'No Skills Project')).toBe(false);
  });

  it('builds a 0-token, bilingual question per requested source, tagged as CV_GROUNDED', () => {
    const sources = builder.listSources(cv);
    const skillNameById = new Map([['skill-node', { en: 'Node.js', vi: 'Node.js' }]]);
    const built = builder.build(sources, 1, 3, skillNameById, 0);

    expect(built).toHaveLength(1);
    const [question] = built;
    expect(question.bankItemId).toBeNull();
    expect(question.provenance.source).toBe('CV_GROUNDED');
    expect(question.content.en).toContain('Payment Gateway');
    expect(question.content.vi.length).toBeGreaterThan(0);
    expect(question.difficulty).toBe(3);
    expect(question.skillIds).toEqual(['skill-node']);
  });

  it('stamps cvProjectIndex only for PROJECT-sourced questions, not EXPERIENCE', () => {
    const sources = builder.listSources(cv);
    const built = builder.build(sources, 2, 3, new Map(), 0);

    const project = built.find((q) => q.provenance.cvProjectIndex !== undefined);
    const experience = built.find((q) => q.provenance.cvProjectIndex === undefined);
    expect(project?.content.en).toContain('Payment Gateway');
    expect(experience?.content.en).toContain('Acme Corp');
  });

  it('respects excludeIndexes so a replan does not reuse the same project twice', () => {
    const sources = builder.listSources(cv);
    const built = builder.build(sources, 1, 3, new Map(), 0, new Set([0]));
    expect(built[0].content.en).toContain('Acme Corp');
  });

  it('falls back to a generic skill label when no name is provided, without crashing', () => {
    const sources = builder.listSources(cv);
    const built = builder.build(sources, 1, 3, new Map(), 0);
    expect(built[0].content.en).not.toContain('undefined');
  });
});
