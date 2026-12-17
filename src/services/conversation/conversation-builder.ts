// Tác dụng: Chuyển SelectedQuestion thành document InterviewQuestion/bản nháp (toQuestionDoc, draftOf,
//   questionFromDraft) và dựng ConversationState ban đầu (buildInitialConversation).
import mongoose from 'mongoose';
import {
  ConversationDraft,
  ConversationSlotState,
  ConversationState,
} from '../../domain/interview/conversation';
import type {
  IInterviewQuestionFollowUp,
  InterviewQuestionKind,
} from '../../models/interview-question.model';
import type { ConversationSlotSeed, SelectedQuestion } from '../selection/types';
import { Line } from './interviewer-lines';

export interface QuestionDocExtras {
  id: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId | string;
  ownerId?: string;
  order: number;
  answerVersion: number;
  kind: InterviewQuestionKind;
  parentQuestionId?: mongoose.Types.ObjectId | string | null;
  interviewerLead: Line | null;
  followUps: IInterviewQuestionFollowUp[];
  askedAt: Date;
}

// Hinh dang document InterviewQuestion tu mot cau da chon (kho / AI / mau).
export function toQuestionDoc(question: SelectedQuestion, extras: QuestionDocExtras) {
  return {
    _id: extras.id,
    sessionId: extras.sessionId,
    ...(extras.ownerId ? { ownerId: extras.ownerId } : {}),
    order: extras.order,
    difficulty: Math.max(1, Math.min(5, Math.round(question.difficulty))),
    content: question.content,
    candidateAnswer: null,
    answerVersion: extras.answerVersion,
    bankItemId: question.bankItemId,
    skillIds: question.skillIds,
    expectedKeyPoints: question.expectedKeyPoints,
    type: question.type,
    provenance: {
      source: question.provenance.source,
      requirementId: question.provenance.requirementId ?? null,
      cvProjectIndex: question.provenance.cvProjectIndex ?? null,
      cvClaimKey: question.provenance.cvClaimKey ?? null,
      contextLabel: question.provenance.contextLabel ?? null,
    },
    phase: question.phase ?? null,
    kind: extras.kind,
    parentQuestionId: extras.parentQuestionId ?? null,
    interviewerLead: extras.interviewerLead,
    followUps: extras.followUps,
    localCoverage: null,
    askedAt: extras.askedAt,
    answeredAt: null,
  };
}

export function draftOf(question: SelectedQuestion): ConversationDraft {
  // JSON thuan (luu Mixed trong Mongo).
  return JSON.parse(JSON.stringify(question)) as ConversationDraft;
}

export function questionFromDraft(draft: ConversationDraft): SelectedQuestion {
  return draft as unknown as SelectedQuestion;
}

// Trang thai ban dau sau khi generate: ke hoach 5 chu de, cau 1 da duoc hoi.
export function buildInitialConversation(
  questions: SelectedQuestion[],
  slots: ConversationSlotSeed[],
  firstQuestionId: string,
  // F-03: ky nang CV chup luc tao phien; null = phien khong co CV.
  cvSkillIds: string[] | null = null
): ConversationState {
  const plan: ConversationSlotState[] = slots.map((seed, index) => ({
    index,
    phase: seed.phase,
    fill: seed.fill,
    targetSource: seed.targetSource,
    targetDifficulty: seed.targetDifficulty,
    preferredTypes: seed.preferredTypes,
    draft: questions[index] ? draftOf(questions[index]) : null,
    questionId: index === 0 ? firstQuestionId : null,
  }));
  const first = questions[0];
  return {
    stage: 'MAIN',
    plan,
    currentQuestionId: firstQuestionId,
    mainAsked: 1,
    followUpsUsed: 0,
    aiProbesUsed: 0,
    replanCount: 0,
    difficultyShift: 0,
    coverageHistory: [],
    skillSignals: [],
    cvSkillIds,
    usedBankItemIds: first?.bankItemId ? [first.bankItemId] : [],
  };
}
