// Tác dụng: Đọc/ghi MongoDB cho blueprint phỏng vấn (tìm bản đã công bố theo vị trí + cấp độ).
import { injectable } from 'tsyringe';
import InterviewBlueprint, { IInterviewBlueprint } from '../models/interview-blueprint.model';
import { BaseRepository } from './base.repository';
import { IInterviewBlueprintRepository } from './interfaces/IInterviewBlueprintRepository';

@injectable()
export class InterviewBlueprintRepository
  extends BaseRepository<IInterviewBlueprint>
  implements IInterviewBlueprintRepository
{
  constructor() {
    super(InterviewBlueprint);
  }

  async findPublishedForRoleLevel(roleId: string, levelId: string): Promise<IInterviewBlueprint | null> {
    return InterviewBlueprint.findOne({ roleId, levelId, status: 'PUBLISHED' })
      .sort({ updatedAt: -1 })
      .exec();
  }

  async findPublished(): Promise<IInterviewBlueprint[]> {
    return InterviewBlueprint.find({ status: 'PUBLISHED' }).sort({ updatedAt: -1 }).exec();
  }
}
