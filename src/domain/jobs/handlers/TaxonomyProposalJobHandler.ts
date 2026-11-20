// Tác dụng: Job `TAXONOMY_PROPOSAL_SCAN` (24h): gom `unmappedTerms` từ CV/JD thành SkillNode
//   `PENDING_REVIEW` cho admin duyệt.
import { injectable, inject } from 'tsyringe';
import { IJobHandler } from '../IJobHandler';
import { ICandidateProfileRepository } from '../../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../../repositories/interfaces/IJobRequirementProfileRepository';
import { ISkillNodeRepository } from '../../../repositories/interfaces/ISkillNodeRepository';
import { normalize } from '../../../services/taxonomy/SkillNormalizer';
import { logger } from '../../../infrastructure/logging/logger';

const MIN_ALIAS_LENGTH = 2;
const MAX_CODE_LENGTH = 60;

// Deterministic, collision-free code for a free-text term proposed from unmappedTerms.
// Admin review (P0-12) renames/reclassifies it once a human confirms the skill is real.
function slugToCode(term: string, usedCodes: Set<string>): string {
  const base =
    term
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, MAX_CODE_LENGTH) || 'TERM';

  let candidate = `PROPOSED_${base}`;
  let suffix = 1;
  while (usedCodes.has(candidate)) {
    candidate = `PROPOSED_${base}_${suffix}`;
    suffix += 1;
  }
  usedCodes.add(candidate);
  return candidate;
}

export type TaxonomyProposalJobData = { requestId?: string | null };

@injectable()
export class TaxonomyProposalJobHandler implements IJobHandler<TaxonomyProposalJobData> {
  public readonly name = 'TAXONOMY_PROPOSAL_SCAN';

  constructor(
    @inject('ICandidateProfileRepository')
    private readonly candidateProfileRepository: ICandidateProfileRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('ISkillNodeRepository')
    private readonly skillNodeRepository: ISkillNodeRepository
  ) {}

  async handle(): Promise<void> {
    const [candidateTerms, jobTerms, pendingNodes] = await Promise.all([
      this.candidateProfileRepository.aggregateUnmappedTerms(),
      this.jobRequirementProfileRepository.aggregateUnmappedTerms(),
      this.skillNodeRepository.findPendingReview(),
    ]);

    // Merge both sources by normalized term so "ReactJS" (CV) and "React.js" (JD) become one proposal.
    const counts = new Map<string, { raw: string; count: number }>();
    for (const { term, count } of [...candidateTerms, ...jobTerms]) {
      const normalized = normalize(term);
      if (!normalized || normalized.length < MIN_ALIAS_LENGTH) continue;
      const existing = counts.get(normalized);
      if (existing) {
        existing.count += count;
      } else {
        counts.set(normalized, { raw: term, count });
      }
    }

    if (counts.size === 0) {
      logger.info('taxonomy.proposal.scan.empty');
      return;
    }

    const usedCodes = new Set(pendingNodes.map((node) => node.code));
    let created = 0;
    let updated = 0;
    let skippedKnown = 0;

    for (const [normalizedAlias, { raw, count }] of counts) {
      const existingNode = await this.skillNodeRepository.findByAliasAnyStatus(normalizedAlias);

      if (existingNode) {
        if (existingNode.status === 'PENDING_REVIEW') {
          await this.skillNodeRepository.update((existingNode._id as any).toString(), {
            proposedCount: existingNode.proposedCount + count,
          });
          updated += 1;
        } else {
          // ACTIVE node already covers this term — SkillNormalizer missed a free-text
          // variant, which is a matching-quality issue, not a new taxonomy proposal.
          skippedKnown += 1;
        }
        continue;
      }

      const code = slugToCode(raw, usedCodes);
      await this.skillNodeRepository.create({
        code,
        name: { en: raw, vi: raw },
        kind: 'CONCEPT',
        aliases: [normalizedAlias],
        status: 'PENDING_REVIEW',
        proposedCount: count,
      });
      created += 1;
    }

    logger.info('taxonomy.proposal.scan.completed', {
      scanned: counts.size,
      created,
      updated,
      skippedKnown,
    });
  }
}
