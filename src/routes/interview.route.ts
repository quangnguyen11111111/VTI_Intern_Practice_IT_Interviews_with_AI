// Tác dụng: Khai báo API phỏng vấn: tạo phiên, SSE, hội thoại theo lượt, giọng nói, lịch sử, thống kê
//   (/api/v1/interviews). Các endpoint: POST / · POST /generate-from-jd · GET /analytics · GET
//   /setup-suggestion · GET /history · GET /:id · GET /:id/stream · POST /:id/generate · POST
//   /:id/progress · POST /:id/turns · POST /:id/transcribe · POST /:id/submit · POST /:id/evaluation/retry ·
//   POST /:id/abandon · GET /:id/practice-topics · GET /:id/topic-progress · GET /:id/avatar/status ·
//   POST|DELETE /:id/avatar/session · POST /:id/avatar/speak · POST /:id/avatar/interrupt ·
//   POST /:id/avatar/nod
import { Router } from 'express';
import {
  authenticate,
  authorize,
  requireOwnership
} from '../middlewares/auth.middleware';
import { InterviewController } from '../controllers/interview.controller';
import { container } from '../config/di';
import { uploadMiddleware, verifyDocumentSignature } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  avatarEmptyBodySchema,
  avatarOpenSchema,
  avatarSpeakSchema,
  avatarStatusSchema,
  interviewAbandonSchema,
  interviewActionSchema,
  interviewAnalyticsQuerySchema,
  interviewCreateSchema,
  interviewGetSchema,
  interviewHistoryQuerySchema,
  interviewJdCreateSchema,
  interviewProgressSchema,
  interviewRetryEvaluationSchema,
  interviewSetupSuggestionSchema,
  interviewSubmitSchema,
  interviewTranscribeSchema,
  interviewTurnSchema
} from '../validators/interview.validator';
import { audioUploadSingle } from '../middlewares/upload.middleware';
import { SpeechController } from '../controllers/speech.controller';
import { AvatarController } from '../controllers/avatar.controller';
import { InterviewSessionModel } from '../models/interview-session.model';
import { RateLimitMiddleware } from '../middlewares/rate-limit.middleware';
import { InterviewQuotaMiddleware } from '../middlewares/interview-quota.middleware';
import { getEnv } from '../config/env';

const router = Router();

const interviewController =
  container.resolve(InterviewController);

const env = getEnv();

const rateLimitMiddleware =
  container.resolve(RateLimitMiddleware);

const requireInterviewOwner = requireOwnership(
  async (req) => {
    const session =
      await InterviewSessionModel.findById(req.params.id)
        .select('_id userId')
        .lean();

    if (!session) {
      return null;
    }

    return {
      ownerId: session.userId,
      resource: session
    };
  },
  {
    resourceName: 'Phiên phỏng vấn',
    notFoundMessage:
      'Phiên phỏng vấn không tồn tại',
    notFoundCode: 'INTERVIEW_NOT_FOUND',
    attachKey: 'interviewSession'
  }
);

const createInterviewRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:create',
    limit: env.RATE_LIMIT_CREATE_INTERVIEW_MAX,
    windowMs:
      env.RATE_LIMIT_CREATE_INTERVIEW_WINDOW_MS,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

const aiRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:ai',
    limit: env.RATE_LIMIT_AI_MAX,
    windowMs: env.RATE_LIMIT_AI_WINDOW_MS,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

const submitRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:submit',
    limit: env.RATE_LIMIT_SUBMIT_MAX,
    windowMs:
      env.RATE_LIMIT_SUBMIT_WINDOW_MS,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

const progressRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:progress',
    limit: env.RATE_LIMIT_PROGRESS_MAX,
    windowMs:
      env.RATE_LIMIT_PROGRESS_WINDOW_MS,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

// P4-21: chuyen loi noi thanh chu — han muc rieng (moi lan goi la mot lan goi AI).
const sttRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:stt',
    limit: env.RATE_LIMIT_STT_MAX,
    windowMs: env.RATE_LIMIT_STT_WINDOW_MS,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

const speechController = container.resolve(SpeechController);

// C5b: gat dau khong goi TTS, rat nhe; han muc rieng de khong an vao han muc speak. Service con chan 1 lan / 3 giay.
const avatarNodRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:avatar-nod',
    limit: 30,
    windowMs: 60_000,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

// CALL-1 C3: nguoi phong van ao — moi lan speak la 1 lan goi Cloud TTS + GPU, han muc rieng.
const avatarRateLimit =
  rateLimitMiddleware.create({
    keyPrefix: 'interview:avatar',
    limit: env.RATE_LIMIT_AVATAR_MAX,
    windowMs: env.RATE_LIMIT_AVATAR_WINDOW_MS,
    keyGenerator: (req) =>
      req.user
        ? req.user._id.toString()
        : req.ip || 'unknown'
  });

const avatarController = container.resolve(AvatarController);

const interviewQuotaMiddleware =
  container
    .resolve(InterviewQuotaMiddleware)
    .create();

router.post(
  '/',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewCreateSchema),
  createInterviewRateLimit,
  interviewController.createSession
);

router.post(
  '/generate-from-jd',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  uploadMiddleware.single('jdFile'),
  verifyDocumentSignature,
  validate(interviewJdCreateSchema),
  createInterviewRateLimit,
  interviewController.createSessionFromJD
);

// ANA-01: Current-user interview analytics
router.get(
  '/analytics',
  authenticate,
  validate(interviewAnalyticsQuerySchema),
  interviewController.getAnalytics
);

// Goi y cau hinh Buoc 4 tu JD+CV. Must be declared before /:id
router.get(
  '/setup-suggestion',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewSetupSuggestionSchema),
  interviewController.getSetupSuggestion
);

// HIS-01: Interview history
// Must be declared before /:id
router.get(
  '/history',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewHistoryQuerySchema),
  interviewController.getHistory
);

router.get(
  '/:id',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewGetSchema),
  requireInterviewOwner,
  interviewController.getSession
);

// 4.4: chu de yeu cua phien da cham xong (nut "Luyen chu de nay" tren trang ket qua). 0 token, chi doc.
router.get(
  '/:id/practice-topics',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewGetSchema),
  requireInterviewOwner,
  interviewController.getPracticeTopics
);

// 4.4: so diem chu de trong tam cua phien luyen chu de voi cac lan truoc (bieu do tren trang ket qua). Chi doc.
router.get(
  '/:id/topic-progress',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewGetSchema),
  requireInterviewOwner,
  interviewController.getTopicProgress
);

router.get(
  '/:id/stream',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(interviewGetSchema),
  requireInterviewOwner,
  interviewController.streamStatus
);

router.post(
  '/:id/generate',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(interviewActionSchema),
  aiRateLimit,
  interviewQuotaMiddleware,
  interviewController.generateQuestions
);

router.post(
  '/:id/progress',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(interviewProgressSchema),
  progressRateLimit,
  interviewController.saveProgress
);

// P4-3: phien hoi thoai — tra loi tung luot. Dung chung han muc voi progress (moi luot la mot yeu cau ngan).
router.post(
  '/:id/turns',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(interviewTurnSchema),
  progressRateLimit,
  interviewController.answerTurn
);

// P4-21: chuyen loi noi thanh chu cho cau hien tai (multipart: audio, questionId, language?, durationMs).
// Khong doi trang thai phien nen khong can Idempotency-Key; han muc ngay nam trong TranscriptionService.
router.post(
  '/:id/transcribe',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  sttRateLimit,
  audioUploadSingle('audio'),
  validate(interviewTranscribeSchema),
  speechController.transcribe
);

// CALL-1 C3: nguoi phong van ao (video WebRTC tu may dung hinh LiveTalking). Khong doi trang thai phien.
// status khong tinh vao han muc (client hoi khi vao phong); cac lenh con lai dung avatarRateLimit.
router.get(
  '/:id/avatar/status',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(avatarStatusSchema),
  avatarController.status
);
router.post(
  '/:id/avatar/session',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  avatarRateLimit,
  validate(avatarOpenSchema),
  avatarController.open
);
router.delete(
  '/:id/avatar/session',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(avatarEmptyBodySchema),
  avatarController.close
);
router.post(
  '/:id/avatar/speak',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  avatarRateLimit,
  validate(avatarSpeakSchema),
  avatarController.speak
);
router.post(
  '/:id/avatar/interrupt',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  avatarRateLimit,
  validate(avatarEmptyBodySchema),
  avatarController.interrupt
);

router.post(
  '/:id/avatar/nod',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  avatarNodRateLimit,
  validate(avatarEmptyBodySchema),
  avatarController.nod
);

router.post(
  '/:id/submit',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(interviewSubmitSchema),
  submitRateLimit,
  interviewController.submitAnswers
);

// C1: cham lai phien bi loi o buoc cham diem (FAILED + failedStage EVALUATION) bang ban nop cu.
// Gioi han goi AI dung chung aiRateLimit; KHONG gan interviewQuotaMiddleware (khong tinh la mot buoi moi);
// so lan cham lai / 24 gio kiem o InterviewWorkflowService.retryEvaluation.
router.post(
  '/:id/evaluation/retry',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(interviewRetryEvaluationSchema),
  aiRateLimit,
  interviewController.retryEvaluation
);

// M2: bo phien (ABANDONED) hoac ket thuc som va cham phan da tra loi (evaluateAnswered). Bat buoc Idempotency-Key +
// expectedVersion. Han muc dung chung progressRateLimit; cham som KHONG tru them quota phong van ngay (da tru luc sinh cau).
router.post(
  '/:id/abandon',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  requireInterviewOwner,
  validate(interviewAbandonSchema),
  progressRateLimit,
  interviewController.abandonSession
);

export default router;