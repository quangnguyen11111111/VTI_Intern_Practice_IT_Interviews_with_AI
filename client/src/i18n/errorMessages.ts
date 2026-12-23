// Tác dụng: Dịch lỗi API theo `code` (F-13). Tiếng Anh: dùng bản `en` của bảng; tiếng Việt: dùng message của
//   server (vốn tiếng Việt, cụ thể nhất), trừ mã mà server trả tiếng Anh / chữ kỹ thuật thì dùng bản `vi`.
//   Mã chưa có trong bảng: giữ message server. Nguồn mã: backend AppError(..., code) + middlewares/error.middleware.ts.
import { translate, type MessageKey } from './translate';
import { getLanguage, type Lang } from './languageStore';

interface ErrorText {
  en: string;
  /** Chỉ khai báo khi message server KHÔNG dùng được cho người dùng Việt (tiếng Anh, lộ chi tiết kỹ thuật). */
  vi?: string;
}

const RETRY_LATER_VI = 'Hệ thống đang bận. Vui lòng thử lại sau ít phút.';
const RETRY_LATER_EN = 'The system is busy. Please try again in a few minutes.';

export const ERROR_MESSAGES: Record<string, ErrorText> = {
  // --- Chung (middlewares/error.middleware.ts) ---
  VALIDATION_ERROR: { en: 'Some of the information is invalid. Please check and try again.' },
  INVALID_JSON: { en: 'The request content is not valid JSON.' },
  PAYLOAD_TOO_LARGE: { en: 'The content is larger than allowed.' },
  UNSUPPORTED_MEDIA_TYPE: { en: 'This content type is not supported here.' },
  UPLOAD_TOO_LARGE: { en: 'The uploaded file is larger than allowed.' },
  INVALID_UPLOAD: { en: 'The upload is invalid.' },
  CONFLICT_ERROR: { en: 'This data already exists.' },
  NOT_FOUND: { en: 'The requested resource was not found.', vi: 'Không tìm thấy tài nguyên được yêu cầu.' },
  REQUEST_FAILED: { en: 'The request failed. Please try again.' },
  INTERNAL_SERVER_ERROR: { en: 'Something went wrong on our side. Please try again.' },
  CORS_ORIGIN_DENIED: { en: 'This origin is not allowed to access the service.' },
  RATE_LIMIT_EXCEEDED: {
    en: 'Too many requests. Please try again later.',
    vi: 'Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau.',
  },
  DEPENDENCY_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },

  // --- Đăng nhập / tài khoản ---
  AUTH_UNAUTHORIZED: {
    en: 'Your session is invalid or has expired. Please log in again.',
    vi: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
  },
  AUTH_INVALID_TOKEN: { en: 'Invalid token. Please log in again.' },
  AUTH_TOKEN_EXPIRED: { en: 'Your token has expired. Please log in again.' },
  AUTH_FORBIDDEN: {
    en: 'You do not have permission to do this.',
    vi: 'Bạn không có quyền thực hiện hành động này.',
  },
  AUTH_ACCOUNT_LOCKED: { en: 'This account has been locked.' },
  // --- AVATAR-1: admin bật / tắt máy GPU ---
  AVATAR_VM_CONTROL_DISABLED: { en: 'GPU machine control is not configured on the server.' },
  AVATAR_VM_BUSY: { en: 'The GPU machine is already starting or stopping. Wait and try again.' },
  AVATAR_VM_NOT_FOUND: { en: 'There is no GPU machine on Google Cloud yet.' },
  AVATAR_VM_NOT_OFF: { en: 'The GPU machine is not off, so it does not need to be started.' },
  AVATAR_VM_ALREADY_OFF: { en: 'The GPU machine is already off.' },
  AVATAR_VM_GCP_PERMISSION: {
    en: 'Google Cloud refused: the backend service account lacks permissions.',
    vi: 'Google Cloud từ chối: tài khoản dịch vụ của backend thiếu quyền (chạy lại make-admin-sa).',
  },
  AVATAR_VM_GCP_STOCKOUT: { en: 'The zone is out of L4 GPUs. Try again later.', vi: 'Zone đang hết GPU L4. Thử lại sau.' },
  AVATAR_VM_GCP_NOT_FOUND: { en: 'The GPU machine was not found on Google Cloud.', vi: 'Không tìm thấy máy GPU trên Google Cloud.' },
  AVATAR_VM_GCP_OTHER: { en: 'Google Cloud reported an error. Try again later.', vi: 'Google Cloud báo lỗi. Thử lại sau.' },
  AUTH_CANNOT_LOCK_SELF: { en: 'You cannot lock your own account.' },
  AUTH_EMAIL_ALREADY_EXISTS: { en: 'This email is already in use.' },
  AUTH_EMAIL_DELIVERY_FAILED: { en: 'We cannot send the verification email right now. Please try again later.' },
  AUTH_EXPIRED_REFRESH_TOKEN: {
    en: 'Your session has expired. Please log in again.',
    vi: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  },
  AUTH_INVALID_REFRESH_TOKEN: {
    en: 'Your session has expired. Please log in again.',
    vi: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  },
  AUTH_TOKEN_REVOKED: {
    en: 'Your session was revoked. Please log in again.',
    vi: 'Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại.',
  },
  AUTH_GOOGLE_ACCOUNT_LINK_REQUIRED: { en: 'This email must be linked manually before signing in with Google.' },
  AUTH_GOOGLE_NOT_CONFIGURED: { en: 'Google sign-in is not configured.', vi: 'Chưa cấu hình đăng nhập bằng Google.' },
  AUTH_GOOGLE_SUBJECT_CONFLICT: { en: 'This account is already linked to a different Google account.' },
  AUTH_GOOGLE_UNAVAILABLE: { en: 'Google sign-in is temporarily unavailable.' },
  AUTH_INVALID_CREDENTIALS: { en: 'Incorrect email or password.' },
  AUTH_INVALID_CURRENT_PASSWORD: { en: 'Your current password is incorrect.' },
  AUTH_INVALID_GOOGLE_CREDENTIAL: {
    en: 'The Google credential is invalid.',
    vi: 'Thông tin đăng nhập Google không hợp lệ.',
  },
  AUTH_PASSWORD_CHANGED: { en: 'Your password was changed by another request. Please try again.' },
  AUTH_PASSWORD_REUSED: { en: 'The new password must be different from the current one.' },
  AUTH_TOO_MANY_REQUESTS: { en: 'Too many password reset requests in the last hour. Please try again later.' },
  AUTH_USER_NOT_FOUND: { en: 'User not found.' },
  ACCOUNT_DELETE_CONFIRMATION_INVALID: { en: 'Please type the confirmation text exactly to confirm.' },
  ACCOUNT_DELETE_PASSWORD_INVALID: { en: 'Incorrect password.' },

  // --- Tải JD / CV ---
  CV_CONSENT_REQUIRED: { en: 'Please agree to CV data processing before uploading.' },
  INTAKE_INPUT_REQUIRED: { en: 'Please provide a file or paste the text.' },
  INTAKE_QUOTA_EXCEEDED: { en: 'You have used all JD/CV uploads for today. Please try again tomorrow.' },
  FILE_SIGNATURE_MISMATCH: {
    en: 'The file is not a real PDF/DOCX (its extension may have been changed). Please upload the original file.',
  },
  UNSUPPORTED_FILE_TYPE: {
    en: 'Only PDF and DOCX files are allowed.',
    vi: 'Chỉ chấp nhận file PDF và DOCX.',
  },
  FILE_PARSE_FAILED: { en: 'Could not read the document.' },
  JD_FILE_REQUIRED: { en: 'Please upload a JD file.', vi: 'Cần tải lên file JD.' },
  CV_NO_TEXT_LAYER: { en: 'The file looks like a scanned image. Export a PDF with text or paste the content.' },
  CV_TOO_SHORT: { en: 'The CV text is too short (at least 200 characters, not counting spaces). Please paste the full CV.' },
  CV_UNREADABLE: { en: 'Could not read the content.' },
  CV_LAYOUT_COMPLEX: { en: 'The CV has multiple columns and was read out of order. Please paste the content instead.' },
  CV_NOT_A_CV: {
    en: 'This does not look like a CV: no familiar sections such as Experience, Education, Skills, Projects or work dates.',
  },
  CV_LOOKS_LIKE_JD: {
    en: 'This looks more like a job description than a CV. Upload the JD in the JD step and your CV here.',
  },
  CV_NO_CONTENT: {
    en: 'No skills, experience, projects or education were found in the CV. Please check the file or paste the CV text.',
  },
  JD_NO_TEXT_LAYER: { en: 'The JD is a scanned image or too short. Use a PDF with text or paste the JD.' },
  JD_TOO_SHORT: { en: 'The JD text is too short (at least 80 characters, not counting spaces). Please paste the full JD.' },
  JD_UNREADABLE: { en: 'Could not read the JD content.' },
  JD_NOT_A_JD: {
    en: 'This does not look like a job description: no sections such as Description, Requirements, Responsibilities or Benefits.',
  },
  JD_LOOKS_LIKE_CV: { en: 'This looks more like a CV than a JD. Upload your CV in the CV step and the job JD here.' },
  JD_NO_REQUIREMENTS: { en: 'No job requirements were found in the JD. Please check the file or paste the JD text.' },
  CANDIDATE_PROFILE_NOT_FOUND: { en: 'CV profile not found.' },
  JOB_PROFILE_NOT_FOUND: { en: 'Job description not found.' },

  // --- Fit / CV theo JD ---
  FIT_ASSESSMENT_NOT_FOUND: { en: 'Fit assessment not found.' },
  FIT_NOT_ACKNOWLEDGED: { en: 'Please confirm you have read the fit report before starting the interview.' },
  FIT_POLICY_NOT_FOUND: { en: 'FitPolicy not found.' },
  FIT_POLICY_EMPTY: { en: 'There is no FitPolicy to copy yet.' },
  FIT_POLICY_NOT_DRAFT: { en: 'Only a DRAFT FitPolicy can be edited. Create a new DRAFT first.' },
  REQUIREMENT_NOT_FOUND: { en: 'Requirement not found in the report.' },
  REWRITE_NEEDS_CONFIRMATION: { en: 'Please confirm you have this skill/requirement before getting a rewrite suggestion.' },
  REWRITE_NOT_APPLICABLE: { en: 'There is no rewrite suggestion for this requirement.' },
  REWRITE_NOTHING_TO_DO: { en: 'There are no requirements left to suggest fixes for.' },
  AI_REWRITE_UNAVAILABLE: { en: 'The AI could not write suggestions right now. Please try again later; each row still has a template.' },

  // --- Phỏng vấn ---
  QUOTA_EXCEEDED: {
    en: 'You have used all interviews for today. Please try again tomorrow.',
    vi: 'Bạn đã dùng hết lượt phỏng vấn trong hôm nay. Vui lòng thử lại vào ngày mai.',
  },
  INTERVIEW_NOT_FOUND: {
    en: 'Interview session not found.',
    vi: 'Không tìm thấy phiên phỏng vấn.',
  },
  INTERVIEW_INVALID_ID: { en: 'Invalid interview ID.', vi: 'Mã phiên phỏng vấn không hợp lệ.' },
  INTERVIEW_NOT_ABANDONABLE: {
    en: 'Only a session that has not started or is in progress can be abandoned (not while generating questions or scoring).',
  },
  EARLY_EVALUATION_NOT_ALLOWED: {
    en: 'This session cannot be ended early and scored yet. Answer more main questions first.',
  },
  EVALUATION_NOT_RETRYABLE: { en: 'Only a session that failed at the scoring step can be re-scored.' },
  EVALUATION_RETRY_LIMIT: { en: 'You have reached the re-scoring limit for the last 24 hours. Please try again later.' },
  STATE_CONFLICT: { en: 'The session has changed. Please reload and try again.' },
  VERSION_CONFLICT: { en: 'Your saved draft is out of date. Please reload.' },
  IDEMPOTENCY_CONFLICT: {
    en: 'This request conflicts with an earlier one. Please reload and try again.',
    vi: 'Yêu cầu này trùng với một yêu cầu trước đó. Vui lòng tải lại trang và thử lại.',
  },
  CONVERSATION_SESSION: {
    en: 'This is a conversational interview: answer one turn at a time.',
    vi: 'Đây là phiên phỏng vấn hội thoại: hãy trả lời theo từng lượt.',
  },
  NOT_CONVERSATION_SESSION: { en: 'This session is not a conversational interview.' },
  CLARIFICATION_LIMIT: { en: 'You have asked about this question several times. Please answer it with your own understanding.' },
  FOCUS_TOPIC_TOO_FEW_QUESTIONS: { en: 'The question bank does not have enough questions for this topic yet.' },
  PRACTICE_TOPICS_NOT_READY: { en: 'The session has not been scored yet, so there are no topics to practise.' },
  TOPIC_PROGRESS_NOT_READY: { en: 'The session has not been scored yet, so topic scores cannot be compared.' },
  SETUP_ROLE_INVALID: { en: 'The role does not exist or is inactive.', vi: 'Vị trí không tồn tại hoặc không hoạt động.' },
  SETUP_LEVEL_INVALID: { en: 'The level does not exist or is inactive.', vi: 'Cấp độ không tồn tại hoặc không hoạt động.' },
  SETUP_TECHNOLOGY_INVALID: {
    en: 'The technology does not exist, is inactive, or does not belong to the selected role.',
    vi: 'Công nghệ không tồn tại, không hoạt động hoặc không thuộc vị trí đã chọn.',
  },
  ABANDON_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },
  CONVERSATION_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },
  INTERVIEW_HISTORY_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },
  INTERVIEW_ANALYTICS_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },
  SETUP_SUGGESTION_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },

  // --- Giọng nói ---
  AUDIO_TOO_LONG: { en: 'The recording is too long.' },
  UNSUPPORTED_AUDIO_TYPE: { en: 'The recording file is not valid.' },
  STT_EMPTY: { en: 'We could not hear you clearly. Try again closer to the microphone.' },
  STT_QUOTA_EXCEEDED: { en: 'You have used all speech-to-text for today.' },
  STT_UNAVAILABLE: { en: 'Could not turn your speech into text. Please type your answer.' },

  // --- AI ---
  AI_PROVIDER_UNAVAILABLE: {
    en: 'The AI service is temporarily unavailable. Please try again later.',
    vi: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
  },
  AI_PROVIDER_REJECTED: {
    en: 'The AI service could not process this request. Please try again later.',
    vi: 'Dịch vụ AI không xử lý được yêu cầu này. Vui lòng thử lại sau.',
  },
  AI_QUOTA_EXHAUSTED: {
    en: 'The AI service has reached its usage limit. Please try again later.',
    vi: 'Dịch vụ AI đã hết hạn mức sử dụng. Vui lòng thử lại sau.',
  },
  AI_OUTPUT_INVALID: {
    en: 'The AI returned an invalid result. Please try again.',
    vi: 'AI trả về kết quả không hợp lệ. Vui lòng thử lại.',
  },
  AI_INPUT_INVALID: {
    en: 'The input for the AI is invalid.',
    vi: 'Dữ liệu gửi cho AI không hợp lệ.',
  },

  // --- Admin ---
  AUDIT_UNAVAILABLE: { en: RETRY_LATER_EN, vi: RETRY_LATER_VI },
  AUDIT_REPLAY: {
    en: 'This request has already been processed.',
    vi: 'Yêu cầu này đã được xử lý trước đó.',
  },
  BLUEPRINT_NOT_FOUND: { en: 'Blueprint not found.' },
  QUESTION_BANK_ITEM_NOT_FOUND: { en: 'Question not found.' },
  QUESTION_BANK_ITEM_NOT_EDITABLE: { en: 'Only DRAFT or IN_REVIEW questions can be edited. Retire it and create a new one.' },
  QUESTION_BANK_ITEM_RETIRED: { en: 'A RETIRED question cannot be published.' },
  QUESTION_BANK_ITEM_KEY_POINTS_INVALID: { en: 'Expected key point weights must sum to 1.0 before publishing.' },
  QUESTION_BANK_ITEM_FOLLOW_UPS_INSUFFICIENT: { en: 'A PUBLISHED question needs more follow-ups.' },
  ROLE_NOT_FOUND: { en: 'Role not found.' },
  LEVEL_NOT_FOUND: { en: 'Level not found.' },
  SKILL_CODE_INVALID: { en: 'Some skill codes are invalid.' },
  TAXONOMY_NOT_FOUND: { en: 'Item not found.' },
  TAXONOMY_CODE_EXISTS: { en: 'This code already exists.' },
  TAXONOMY_NOT_PENDING: { en: 'Only a SkillNode in PENDING_REVIEW can be approved.' },
  TAXONOMY_PARENT_CYCLE: { en: 'This parent would create a loop in the skill tree.' },
  TAXONOMY_PARENT_NOT_FOUND: { en: 'The parent skill does not exist.' },
  AI_DRAFT_UNSUPPORTED: { en: 'The AI provider cannot draft questions.', vi: 'AI hiện tại không hỗ trợ soạn câu hỏi.' },
  AI_EXTRACTION_UNSUPPORTED: { en: 'The AI provider cannot extract documents.', vi: 'AI hiện tại không hỗ trợ trích xuất tài liệu.' },
  AI_PERSONALIZE_UNSUPPORTED: {
    en: 'The AI provider cannot personalise questions.',
    vi: 'AI hiện tại không hỗ trợ cá nhân hoá câu hỏi.',
  },
  AI_PROBE_UNSUPPORTED: { en: 'The AI provider cannot ask follow-up questions.', vi: 'AI hiện tại không hỗ trợ câu hỏi nối tiếp.' },
};

/**
 * Thông báo hiển thị cho một lỗi API.
 * - Có `code` trong bảng: en → bản en; vi → bản vi nếu có, không thì message server.
 * - Không có / mã lạ: message server; server cũng không có → câu chung theo ngôn ngữ.
 */
export function localizeError(code: string | undefined, serverMessage: string | undefined, lang: Lang): string {
  const entry = code ? ERROR_MESSAGES[code] : undefined;
  if (entry) {
    if (lang === 'en') return entry.en;
    if (entry.vi) return entry.vi;
  }
  if (serverMessage) return serverMessage;
  return translate(lang, 'common.requestFailed');
}

/**
 * Thông báo cho một lỗi bắt được trong catch, theo ngôn ngữ giao diện hiện tại: lỗi API / Error có message thì dịch
 * theo code, không có gì dùng được thì câu mặc định `fallbackKey`. Thay cho mẫu cũ
 * `err instanceof Error ? err.message : '...'` (mẫu cũ bỏ sót ApiError vì request() ném object thường, không phải Error).
 */
export function describeError(error: unknown, fallbackKey: MessageKey, lang: Lang = getLanguage()): string {
  return localizeThrownError(error, lang) ?? translate(lang, fallbackKey);
}

/**
 * Dịch lại một lỗi đã ném ra (ApiError hoặc Error kèm code) theo ngôn ngữ chỉ định, vd ngôn ngữ của phòng phỏng vấn.
 * Trả undefined nếu không phải lỗi có message.
 */
export function localizeThrownError(error: unknown, lang: Lang): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const { code, serverMessage, message } = error as { code?: unknown; serverMessage?: unknown; message?: unknown };
  const raw = typeof serverMessage === 'string' ? serverMessage : typeof message === 'string' ? message : undefined;
  if (typeof code !== 'string' && !raw) return undefined;
  return localizeError(typeof code === 'string' ? code : undefined, raw, lang);
}
