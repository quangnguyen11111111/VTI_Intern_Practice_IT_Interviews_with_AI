// Tác dụng: Bản đồ điểm yếu kỹ năng từ lịch sử phiên của user (ưu tiên hỏi lại).
import { injectable } from 'tsyringe';
import mongoose from 'mongoose';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';

const NEUTRAL_WEAKNESS = 0.5; // khong co lich su -> khong thien vi, coi nhu trung binh.
const MAX_SCORE = 10; // thang diem cua InterviewQuestion.score (0-10, xem output-validation.ts).

// P2-8: weaknessMatch tinh "on-the-fly" tu lich su phien cua chinh user — diem cang thap cho mot skill
// thi weaknessMatch cang cao, de QuestionSelectionService (w1) uu tien hoi lai nhung ky nang con yeu.
// Chi nhin duoc lich su cho cac cau hoi da duoc snapshot voi skillIds (P2-10) va da co score (da danh gia).
@injectable()
export class UserSkillProfileService {
  async getWeaknessMap(userId: string, skillIds: string[]): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (skillIds.length === 0 || !mongoose.isValidObjectId(userId)) return result;

    const sessionIds = await InterviewSessionModel.find({ userId }).distinct('_id');
    if (sessionIds.length === 0) return result;

    const rows = await InterviewQuestionModel.aggregate<{ _id: string; avgScore: number }>([
      {
        $match: {
          sessionId: { $in: sessionIds },
          score: { $ne: null },
          skillIds: { $in: skillIds.map((id) => new mongoose.Types.ObjectId(id)) },
        },
      },
      { $unwind: '$skillIds' },
      { $match: { skillIds: { $in: skillIds.map((id) => new mongoose.Types.ObjectId(id)) } } },
      { $group: { _id: '$skillIds', avgScore: { $avg: '$score' } } },
    ]);

    for (const row of rows) {
      const normalizedScore = Math.max(0, Math.min(1, row.avgScore / MAX_SCORE));
      result.set(row._id.toString(), 1 - normalizedScore);
    }
    return result;
  }

  async getWeaknessMatch(userId: string, skillId: string): Promise<number> {
    const map = await this.getWeaknessMap(userId, [skillId]);
    return map.get(skillId) ?? NEUTRAL_WEAKNESS;
  }

  weaknessMatchFor(skillIds: string[], weaknessMap: Map<string, number>): number {
    if (skillIds.length === 0) return NEUTRAL_WEAKNESS;
    const scores = skillIds.map((id) => weaknessMap.get(id) ?? NEUTRAL_WEAKNESS);
    return scores.reduce((sum, value) => sum + value, 0) / scores.length;
  }
}
