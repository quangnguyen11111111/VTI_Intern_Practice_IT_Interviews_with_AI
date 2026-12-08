// Tác dụng: Danh sách luồng các chức năng PHỎNG VẤN (chuẩn bị phiên, sinh câu hỏi, hội thoại theo lượt, giọng nói, người phỏng vấn ảo, chấm điểm, lịch sử, luồng bài thi cũ).
//   Mỗi chức năng một file trong thư mục `interview/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ.
import { FeatureFlowSpec } from '../flow-types';
import { flow as interviewSetup } from './interview/interview-setup';
import { flow as questionGeneration } from './interview/question-generation';
import { flow as conversation } from './interview/conversation';
import { flow as voiceAnswer } from './interview/voice-answer';
import { flow as virtualInterviewer } from './interview/virtual-interviewer';
import { flow as evaluationResult } from './interview/evaluation-result';
import { flow as historyAnalytics } from './interview/history-analytics';
import { flow as abandonResume } from './interview/abandon-resume';
import { flow as practiceWeakTopics } from './interview/practice-weak-topics';
import { flow as legacyExam } from './interview/legacy-exam';

export const INTERVIEW_FLOWS: FeatureFlowSpec[] = [interviewSetup, questionGeneration, conversation, voiceAnswer, virtualInterviewer, evaluationResult, practiceWeakTopics, abandonResume, historyAnalytics, legacyExam];
