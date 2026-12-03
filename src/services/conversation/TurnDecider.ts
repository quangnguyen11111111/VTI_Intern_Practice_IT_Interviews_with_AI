// Tác dụng: Quyết định FOLLOW_UP \| NEXT \| CLOSING \| FINISH; chọn câu nối tiếp theo ý chính còn thiếu (F-06).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: ConversationService.planNext.
 * Luật quyết định (decideTurn), F-06 (30/11/2026): câu kết → FINISH. Chỉ câu CHÍNH chưa hỏi nối tiếp, còn lượt nối tiếp
 * (MAX_FOLLOW_UPS) mới được hỏi thêm:
 * - VÙNG XÁM [0,2; 0,6) → hỏi vào ý còn thiếu (intent GAP). Nguồn: AI probe TRƯỚC nếu câu thuộc giai đoạn ưu tiên
 *   (aiPriority: không phải câu mở đầu / DISCOVERY), AI sẵn sàng và còn quota (≤ MAX_AI_PROBES); không thì câu kho
 *   nhắm đúng ý còn thiếu nặng nhất (targetKeyPointId); kho không có câu nào nhắm ý còn thiếu → AI (nếu được) → TEMPLATE.
 *   Câu kho được giữ làm dự phòng khi AI lỗi (bankFollowUp). Dữ liệu cũ chưa gắn ý → chọn theo ngưỡng coverage như trước.
 * - STRONG → đào sâu (intent DEEPEN) bằng câu kho purpose DEEPEN; câu không có câu đào sâu → sang câu tiếp.
 * Còn lại: còn ô chính chưa hỏi → NEXT, hết ô → CLOSING.
 */
import { MAX_AI_PROBES, MAX_FOLLOW_UPS } from '../../domain/interview/constants';
import { AnswerAssessment, GREY_ZONE_HIGH, GREY_ZONE_LOW } from './AnswerAssessor';

// Quyet dinh buoc tiep theo sau mot cau tra loi (ham thuan, khong I/O).

export interface BankFollowUp {
  whenCoverageBelow: number;
  text: { en: string; vi: string };
  // F-06: GAP (mac dinh) = hoi lai y con thieu; DEEPEN = dao sau khi tra loi STRONG.
  purpose?: 'GAP' | 'DEEPEN';
  // id y chinh (vd "KP-2") ma cau GAP nham toi; null/khong co = du lieu cu chua gan.
  targetKeyPointId?: string | null;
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
  // F-06: id cac y chinh con thieu, NANG NHAT TRUOC (ConversationService sap theo weight).
  missingKeyPointIds?: string[];
  // F-06: cau nay uu tien AI probe (xem isAiProbePriority).
  aiPriority?: boolean;
}

export type FollowUpSource = 'BANK' | 'AI' | 'TEMPLATE';
export type FollowUpIntent = 'GAP' | 'DEEPEN';

export type TurnDecision =
  // source = AI thi bankFollowUp (neu co) la cau du phong khi AI loi.
  | { action: 'FOLLOW_UP'; source: FollowUpSource; intent: FollowUpIntent; bankFollowUp?: BankFollowUp }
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

// F-06: cau mo dau / DISCOVERY dung cau kho (hoi ve ban than, khong can doc cau tra loi de hoi tiep);
// cau ky thuat (JD_TECHNICAL, CV_DEEP_DIVE, SCENARIO, va cau luong MANUAL khong co phase) uu tien AI probe.
export function isAiProbePriority(phase: string | null | undefined, questionType: string | null | undefined): boolean {
  return phase !== 'OPENING' && phase !== 'CLOSING' && questionType !== 'DISCOVERY';
}

// Cach chon cu (truoc F-06), dung cho du lieu chua gan y chinh: muc co nguong whenCoverageBelow > coverage va nho
// nhat (sat voi muc do thieu); khong muc nao khop thi lay muc nguong cao nhat.
export function pickBankFollowUp(followUps: BankFollowUp[], coverage: number): BankFollowUp | null {
  if (followUps.length === 0) return null;
  const matching = followUps
    .filter((f) => coverage < f.whenCoverageBelow)
    .sort((a, b) => a.whenCoverageBelow - b.whenCoverageBelow);
  if (matching.length > 0) return matching[0];
  return [...followUps].sort((a, b) => b.whenCoverageBelow - a.whenCoverageBelow)[0];
}

// F-06: cau kho cho truong hop thieu y. Uu tien cau nham dung y con thieu nang nhat. Du lieu cu (khong cau nao
// gan y) -> cach chon theo nguong. Da gan y nhung khong cau nao nham y con thieu -> null (khong hoi lai y da tra loi).
export function pickGapFollowUp(followUps: BankFollowUp[], missingKeyPointIds: string[], coverage: number): BankFollowUp | null {
  const gaps = followUps.filter((f) => (f.purpose ?? 'GAP') === 'GAP');
  for (const id of missingKeyPointIds) {
    const hit = gaps.find((f) => f.targetKeyPointId === id);
    if (hit) return hit;
  }
  const tagged = followUps.some((f) => f.purpose === 'DEEPEN' || !!f.targetKeyPointId);
  if (tagged) return null;
  return pickBankFollowUp(followUps, coverage);
}

export function decideTurn(input: TurnDecisionInput): TurnDecision {
  if (input.currentKind === 'CLOSING') return { action: 'FINISH' };

  const canFollowUp = input.currentKind === 'MAIN' && !input.mainAlreadyFollowedUp && input.followUpsUsed < MAX_FOLLOW_UPS;

  if (canFollowUp && isGreyZone(input.assessment)) {
    const bank = pickGapFollowUp(input.bankFollowUps, input.missingKeyPointIds ?? [], input.assessment.coverage);
    const aiOk = input.aiAvailable && input.aiProbesUsed < MAX_AI_PROBES;
    if (aiOk && (input.aiPriority || !bank)) {
      return { action: 'FOLLOW_UP', source: 'AI', intent: 'GAP', ...(bank ? { bankFollowUp: bank } : {}) };
    }
    if (bank) return { action: 'FOLLOW_UP', source: 'BANK', intent: 'GAP', bankFollowUp: bank };
    return { action: 'FOLLOW_UP', source: 'TEMPLATE', intent: 'GAP' };
  }

  // F-06: tra loi tot thi dao sau (nguoi phong van that tim gioi han cua nguoi gioi), chi bang cau kho DEEPEN.
  if (canFollowUp && input.assessment.quality === 'STRONG' && !input.assessment.empty) {
    const deepen = input.bankFollowUps.find((f) => f.purpose === 'DEEPEN');
    if (deepen) return { action: 'FOLLOW_UP', source: 'BANK', intent: 'DEEPEN', bankFollowUp: deepen };
  }

  return input.remainingMainSlots > 0 ? { action: 'NEXT' } : { action: 'CLOSING' };
}

// Diem tam (0-10) cho AdaptivePlanner.replan: trung binh do phu cua toi da 2 chu de gan nhat.
export function recentScoreFor(coverageHistory: number[]): number | null {
  const recent = coverageHistory.slice(-2);
  if (recent.length === 0) return null;
  return Math.round((recent.reduce((sum, c) => sum + c, 0) / recent.length) * 100) / 10;
}
