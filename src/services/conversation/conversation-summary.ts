// Tác dụng: summarizeConversation: bản rút gọn an toàn của ConversationState trả cho client (không lộ
//   plan/draft/expectedKeyPoints).
import {
  MAIN_QUESTION_COUNT,
  MAX_CLARIFICATIONS_PER_QUESTION,
  MAX_CLARIFICATIONS_PER_SESSION,
  MAX_FOLLOW_UPS,
} from '../../domain/interview/constants';
import { ConversationState, ConversationSummary } from '../../domain/interview/conversation';

// Ban rut gon an toan de tra cho client: khong lo plan/draft/expectedKeyPoints/tin hieu ky nang.
export function summarizeConversation(state: ConversationState | null | undefined): ConversationSummary | null {
  if (!state) return null;
  return {
    stage: state.stage,
    currentQuestionId: state.currentQuestionId ?? null,
    mainAsked: state.mainAsked ?? 0,
    mainTotal: Math.max(1, (state.plan ?? []).length || MAIN_QUESTION_COUNT),
    followUpsUsed: state.followUpsUsed ?? 0,
    followUpsMax: MAX_FOLLOW_UPS,
    clarificationsUsed: state.clarificationsUsed ?? 0,
    clarificationsMax: MAX_CLARIFICATIONS_PER_SESSION,
    clarificationsPerQuestion: MAX_CLARIFICATIONS_PER_QUESTION,
  };
}
