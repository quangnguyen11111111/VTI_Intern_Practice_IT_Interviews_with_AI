// Tác dụng: Kiểm thử job đề xuất kỹ năng mới vào cây kỹ năng.
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { TaxonomyProposalJobHandler } from '../../src/domain/jobs/handlers/TaxonomyProposalJobHandler';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { ISkillNode } from '../../src/models/skill-node.model';

const id = () => new mongoose.Types.ObjectId();

function fakeNode(code: string, status: ISkillNode['status'], proposedCount = 0): ISkillNode {
  return { _id: id(), code, status, proposedCount } as unknown as ISkillNode;
}

function makeHandler(opts: {
  candidateTerms: { term: string; count: number }[];
  jobTerms: { term: string; count: number }[];
  pendingNodes?: ISkillNode[];
  findByAliasAnyStatus?: (alias: string) => Promise<ISkillNode | null>;
}) {
  const created: any[] = [];
  const updated: { id: string; data: any }[] = [];

  const skillNodeRepository = {
    findPendingReview: async () => opts.pendingNodes ?? [],
    findByAliasAnyStatus: opts.findByAliasAnyStatus ?? (async () => null),
    create: async (data: any) => {
      created.push(data);
      return { ...data, _id: id() } as unknown as ISkillNode;
    },
    update: async (nodeId: string, data: any) => {
      updated.push({ id: nodeId, data });
      return null;
    },
  } as unknown as ISkillNodeRepository;

  const candidateProfileRepository = {
    aggregateUnmappedTerms: async () => opts.candidateTerms,
  } as unknown as ICandidateProfileRepository;

  const jobRequirementProfileRepository = {
    aggregateUnmappedTerms: async () => opts.jobTerms,
  } as unknown as IJobRequirementProfileRepository;

  const handler = new TaxonomyProposalJobHandler(
    candidateProfileRepository,
    jobRequirementProfileRepository,
    skillNodeRepository
  );

  return { handler, created, updated };
}

describe('TaxonomyProposalJobHandler', () => {
  it('creates a PENDING_REVIEW SkillNode for a brand-new unmapped term', async () => {
    const { handler, created } = makeHandler({
      candidateTerms: [{ term: 'Elasticache', count: 2 }],
      jobTerms: [],
    });

    await handler.handle({});

    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      status: 'PENDING_REVIEW',
      kind: 'CONCEPT',
      proposedCount: 2,
      aliases: ['elasticache'],
    });
    expect(created[0].code).toMatch(/^PROPOSED_ELASTICACHE$/);
  });

  it('merges CV and JD occurrences of the same term by normalized alias', async () => {
    const { handler, created } = makeHandler({
      candidateTerms: [{ term: 'Zod', count: 1 }],
      jobTerms: [{ term: 'zod', count: 3 }],
    });

    await handler.handle({});

    expect(created).toHaveLength(1);
    expect(created[0].proposedCount).toBe(4);
  });

  it('increments proposedCount on an existing PENDING_REVIEW node instead of duplicating it', async () => {
    const pending = fakeNode('PROPOSED_ZOD', 'PENDING_REVIEW', 5);
    const { handler, created, updated } = makeHandler({
      candidateTerms: [{ term: 'zod', count: 2 }],
      jobTerms: [],
      pendingNodes: [pending],
      findByAliasAnyStatus: async () => pending,
    });

    await handler.handle({});

    expect(created).toHaveLength(0);
    expect(updated).toEqual([{ id: (pending._id as any).toString(), data: { proposedCount: 7 } }]);
  });

  it('skips a term that already matches an ACTIVE SkillNode', async () => {
    const active = fakeNode('REACT', 'ACTIVE');
    const { handler, created, updated } = makeHandler({
      candidateTerms: [{ term: 'react', count: 1 }],
      jobTerms: [],
      findByAliasAnyStatus: async () => active,
    });

    await handler.handle({});

    expect(created).toHaveLength(0);
    expect(updated).toHaveLength(0);
  });

  it('is a no-op when there are no unmapped terms', async () => {
    const { handler, created, updated } = makeHandler({ candidateTerms: [], jobTerms: [] });

    await expect(handler.handle({})).resolves.toBeUndefined();
    expect(created).toHaveLength(0);
    expect(updated).toHaveLength(0);
  });
});
