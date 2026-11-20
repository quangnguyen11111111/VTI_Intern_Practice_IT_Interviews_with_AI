// Tác dụng: Đọc/ghi MongoDB cho cây kỹ năng (kỹ năng đang dùng, tìm theo bí danh, kỹ năng chờ duyệt).
import { injectable } from 'tsyringe';
import SkillNode, { ISkillNode } from '../models/skill-node.model';
import { BaseRepository } from './base.repository';
import { ISkillNodeRepository } from './interfaces/ISkillNodeRepository';

@injectable()
export class SkillNodeRepository extends BaseRepository<ISkillNode> implements ISkillNodeRepository {
  constructor() {
    super(SkillNode);
  }

  async findAllActive(): Promise<ISkillNode[]> {
    return SkillNode.find({ status: 'ACTIVE' }).exec();
  }

  async findByAliases(aliases: string[]): Promise<ISkillNode[]> {
    if (aliases.length === 0) return [];
    return SkillNode.find({ status: 'ACTIVE', aliases: { $in: aliases } }).exec();
  }

  async findByAliasAnyStatus(alias: string): Promise<ISkillNode | null> {
    return SkillNode.findOne({ aliases: alias, status: { $ne: 'INACTIVE' } }).exec();
  }

  async findPendingReview(): Promise<ISkillNode[]> {
    return SkillNode.find({ status: 'PENDING_REVIEW' }).sort({ proposedCount: -1 }).exec();
  }
}
