// Tác dụng: Quyết định FOLLOW_UP \| NEXT \| CLOSING \| FINISH; chọn follow-up theo ngưỡng coverage.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: ConversationService.planNext.
 * Luật quyết định (decideTurn): câu kết → FINISH. Câu chính, độ phủ trong VÙNG XÁM [0,2; 0,6), chưa hỏi nối tiếp câu này,
 * còn lượt nối tiếp (MAX_FOLLOW_UPS) → FOLLOW_UP; nguồn ưu tiên BANK → AI (aiAvailable, ≤ MAX_AI_PROBES) → TEMPLATE.
 * Còn ô chính chưa hỏi → NEXT, hết ô → CLOSING. Trả lời rất tốt hoặc rất kém đều sang câu tiếp, không hỏi thêm.
 */
import { MAX_AI_PROBES, MAX_FOLLOW_UPS } from '../../domain/interview/constants';
import { AnswerAssessment, GREY_ZONE_HIGH, GREY_ZONE_LOW } from './AnswerAssessor';

// Quyet dinh buoc tiep theo sau mot cau tra loi (ham thuan, khong I/O).

export interface BankFollowUp {
  whenCoverageBelow: number;
  text: { en: string; vi: string };
}

export interface TurnDecisionInput {
  currentKind: 'MAIN' | 'FOLLOW_UP' | 'CLOSING';
  assessment: AnswerAssessment;
  // Cau chinh dang xet da duoc hoi noi tiep chua (moi cau chinh toi da 1 cau noi tiep).
  mainAlreadyFollowedUp: boolean;
  followUpsUsed: number;
  aiProbesUsed: number;
  // followUps cua cau chinh trong kho (rong voi cau ca nhan hoa/mau).
  bankFollowUps: BankFollowUp[];
  aiAvailable: boolean;
  // So o chu de chinh chua hoi.
  remainingMainSlots: number;
}

export type FollowUpSource = 'BANK' | 'AI' | 'TEMPLATE';

export type TurnDecision =
  | { action: 'FOLLOW_UP'; source: FollowUpSource; bankFollowUp?: BankFollowUp }
  | { action: 'NEXT' }
  | { action: 'CLOSING' }
  | { action: 'FINISH' };

export function isGreyZone(assessment: AnswerAssessment): boolean {
  return (
    !assessment.empty &&
    !assessment.dontKnow &&
    assessment.coverage >= GREY_ZONE_LOW &&
    assessment.coverage < GREY_ZONE_HIGH
  );
}

// Chon cau noi tiep trong kho: muc co nguong whenCoverageBelow > coverage va nho nhat (sat voi muc do thieu);
// khong muc nao khop thi lay muc nguong cao nhat — van uu tien kho hon AI.
export function pickBankFollowUp(followUps: BankFollowUp[], coverage: number): BankFollowUp | null {
  if (followUps.length === 0) return null;
  const matching = followUps
    .filter((f) => coverage < f.whenCoverageBelow)
    .sort((a, b) => a.whenCoverageBelow - b.whenCoverageBelow);
  if (matching.length > 0) return matching[0];
  return [...followUps].sort((a, b) => b.whenCoverageBelow - a.whenCoverageBelow)[0];
}

export function decideTurn(input: TurnDecisionInput): TurnDecision {
  if (input.currentKind === 'CLOSING') return { action: 'FINISH' };

  const canFollowUp =
    input.currentKind === 'MAIN' &&
    !input.mainAlreadyFollowedUp &&
    input.followUpsUsed < MAX_FOLLOW_UPS &&
    isGreyZone(input.assessment);

  if (canFollowUp) {
    const bank = pickBankFollowUp(input.bankFollowUps, input.assessment.coverage);
    if (bank) return { action: 'FOLLOW_UP', source: 'BANK', bankFollowUp: bank };
    if (input.aiAvailable && input.aiProbesUsed < MAX_AI_PROBES) return { action: 'FOLLOW_UP', source: 'AI' };
    return { action: 'FOLLOW_UP', source: 'TEMPLATE' };
  }

  return input.remainingMainSlots > 0 ? { action: 'NEXT' } : { action: 'CLOSING' };
}

// Diem tam (0-10) cho AdaptivePlanner.replan: trung binh do phu cua toi da 2 chu de gan nhat.
export function recentScoreFor(coverageHistory: number[]): number | null {
  const recent = coverageHistory.slice(-2);
  if (recent.length === 0) return null;
  return Math.round((recent.reduce((sum, c) => sum + c, 0) / recent.length) * 100) / 10;
}
