// Tác dụng: Hằng số mặc định của phòng phỏng vấn (số câu, thời gian mỗi câu), bản sao giá trị mặc định
//   ở backend để đồng hồ có giá trị dự phòng.
// Mirrors the backend defaults (src/domain/interview/constants.ts,
// InterviewSession setupData schema) so the timer has a sane fallback before
// a session's real question count and secondsPerQuestion have loaded.
export const DEFAULT_QUESTION_COUNT = 5;
export const DEFAULT_SECONDS_PER_QUESTION = 300;

// Nhan giai doan cua buoi phong van mo phong (phien co JD + CV).
export const PHASE_LABEL: Record<'OPENING' | 'CV_DEEP_DIVE' | 'JD_TECHNICAL' | 'SCENARIO' | 'CLOSING', { vi: string; en: string }> = {
  OPENING: { vi: 'Mở đầu', en: 'Opening' },
  CV_DEEP_DIVE: { vi: 'Dự án trong CV', en: 'CV deep dive' },
  JD_TECHNICAL: { vi: 'Kỹ thuật theo JD', en: 'JD technical' },
  SCENARIO: { vi: 'Tình huống', en: 'Scenario' },
  CLOSING: { vi: 'Câu hỏi của bạn', en: 'Your questions' },
};

// Phien hoi thoai: con <= nguong nay (giay) thi dong ho tung luot doi mau canh bao.
export const TURN_WARNING_SECONDS = 30;

// Whole-session countdown = per-question allowance from setup x question count.
export const computeSessionTimerSeconds = (
  secondsPerQuestion: number | undefined,
  questionCount: number,
): number =>
  (secondsPerQuestion ?? DEFAULT_SECONDS_PER_QUESTION) * (questionCount || DEFAULT_QUESTION_COUNT);
