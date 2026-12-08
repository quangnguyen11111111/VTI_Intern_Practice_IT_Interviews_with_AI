// Tác dụng: Chuỗi giao diện phòng phỏng vấn (F-13 đợt 3): màn hình tải / chờ AI, phòng bài thi 5 câu kiểu cũ, lỗi khi
//   mở phiên, và vài chữ còn sót của phòng hội thoại. Phòng hội thoại dịch theo `lang` của phiên, các màn khác theo
//   ngôn ngữ giao diện.
import type { DictionaryModule } from './module';

const vi = {
  'room.loading': 'Đang tải phòng phỏng vấn...',
  'room.loadFailed': 'Không thể tải dữ liệu',
  'room.notFound': 'Không tìm thấy phiên phỏng vấn.',
  'room.backHome': 'Về trang chủ',

  'room.error.quotaExceeded': 'Bạn đã hết lượt tạo phỏng vấn trong ngày. Vui lòng thử lại vào ngày mai.',
  'room.error.generateFailed': 'Không thể khởi tạo câu hỏi phỏng vấn bằng AI.',
  'room.error.aiFailed': 'Lỗi trong quá trình xử lý bằng AI.',
  'room.error.autoClosed': 'Phiên này đã tự đóng vì quá lâu không hoạt động. Hãy tạo phiên mới.',
  'room.error.abandoned': 'Bạn đã bỏ phiên này. Hãy tạo phiên mới để luyện tiếp.',
  'room.error.load': 'Không thể tải phiên phỏng vấn. Vui lòng kiểm tra kết nối.',
  'room.error.syncFailed': 'Không thể đồng bộ trạng thái phỏng vấn',
  'room.error.streamFallback': 'Luồng trạng thái bị ngắt; đang chuyển sang polling',
  'room.error.saveRetrying': 'Lưu thất bại, đang thử lại...',
  'room.error.saveFailed': 'Không lưu được bài làm.',

  'room.wait.preparingTitle': 'Hệ thống AI đang chuẩn bị...',
  'room.wait.evaluatingTitle': 'Hệ thống AI đang chấm điểm...',
  'room.wait.elapsed': 'Thời gian chờ: {time}',
  'room.wait.prepare1': 'Đang khởi tạo máy chủ AI...',
  'room.wait.prepare2': 'Đang phân tích thông tin hồ sơ của bạn...',
  'room.wait.prepare3': 'Đang nghiên cứu Job Description (JD)...',
  'room.wait.prepare4': 'Đang soạn bộ câu hỏi phù hợp với năng lực...',
  'room.wait.prepare5': 'Đang kiểm tra độ khó và phân loại câu hỏi...',
  'room.wait.prepare6': 'Sắp hoàn tất, vui lòng đợi thêm chút nữa...',
  'room.wait.evaluate1': 'Đang khởi tạo bộ chấm điểm AI...',
  'room.wait.evaluate2': 'Đang đọc và phân tích các câu trả lời của bạn...',
  'room.wait.evaluate3': 'Đang đối chiếu với đáp án chuẩn...',
  'room.wait.evaluate4': 'Đang chấm điểm từng tiêu chí...',
  'room.wait.evaluate5': 'Đang tổng hợp nhận xét và đề xuất cải thiện...',
  'room.wait.evaluate6': 'Sắp có kết quả, vui lòng đợi thêm chút nữa...',

  'room.exam.unanswered': 'Bạn chưa trả lời câu hỏi số {number}. Vui lòng hoàn thiện nốt trước khi nộp bài.',
  'room.exam.submitFailed': 'Có lỗi xảy ra khi nộp bài. Vui lòng thử lại.',
  'room.exam.timeLeft': 'Thời gian còn lại',
  'room.exam.progress': 'Tiến trình',
  'room.exam.saving': 'Đang lưu...',
  'room.exam.saved': 'Đã lưu',
  'room.exam.submit': 'Nộp bài',
  'room.exam.intro': 'Phiên phỏng vấn mô phỏng dựa trên JD và CV của bạn: mở đầu → dự án trong CV → kỹ thuật theo JD → tình huống thực tế.',
  'room.exam.introWithTitle':
    'Phiên phỏng vấn mô phỏng cho vị trí {title} dựa trên JD và CV của bạn: mở đầu → dự án trong CV → kỹ thuật theo JD → tình huống thực tế.',
  'room.exam.questionList': 'Danh sách câu hỏi',
  'room.exam.current': 'Đang chọn',
  'room.exam.answered': 'Đã trả lời',
  'room.exam.notAnswered': 'Chưa trả lời',
  'room.exam.pickQuestion': 'Vui lòng chọn câu hỏi từ danh sách.',
  'room.exam.questionTitle': 'Câu hỏi {number}',
  'room.exam.yourAnswer': 'Câu trả lời của bạn',
  'room.exam.answerPlaceholder': 'Nhập câu trả lời của bạn tại đây...',

  'room.chars': '{count} ký tự',
  'room.chat.intro': 'Buổi phỏng vấn mô phỏng dựa trên JD và CV của bạn. Người phỏng vấn sẽ hỏi tiếp dựa trên câu trả lời của bạn.',
  'room.chat.introWithTitle':
    'Buổi phỏng vấn mô phỏng cho vị trí {title} dựa trên JD và CV của bạn. Người phỏng vấn sẽ hỏi tiếp dựa trên câu trả lời của bạn.',
} as const;

const en = {
  'room.loading': 'Loading the interview room...',
  'room.loadFailed': 'Could not load data',
  'room.notFound': 'Interview session not found.',
  'room.backHome': 'Back to home',

  'room.error.quotaExceeded': 'You have used up today’s interview quota. Please try again tomorrow.',
  'room.error.generateFailed': 'Could not generate interview questions with AI.',
  'room.error.aiFailed': 'An error occurred during AI processing.',
  'room.error.autoClosed': 'This session was closed automatically after being inactive too long. Please start a new one.',
  'room.error.abandoned': 'You abandoned this session. Start a new one to keep practising.',
  'room.error.load': 'Could not load the interview session. Please check your connection.',
  'room.error.syncFailed': 'Could not sync the interview status',
  'room.error.streamFallback': 'Status stream disconnected; switching to polling',
  'room.error.saveRetrying': 'Saving failed, retrying...',
  'room.error.saveFailed': 'Failed to save progress.',

  'room.wait.preparingTitle': 'The AI is getting ready...',
  'room.wait.evaluatingTitle': 'The AI is scoring...',
  'room.wait.elapsed': 'Waiting time: {time}',
  'room.wait.prepare1': 'Starting the AI server...',
  'room.wait.prepare2': 'Analysing your profile...',
  'room.wait.prepare3': 'Studying the Job Description (JD)...',
  'room.wait.prepare4': 'Writing questions that fit your level...',
  'room.wait.prepare5': 'Checking difficulty and classifying questions...',
  'room.wait.prepare6': 'Almost done, please wait a little longer...',
  'room.wait.evaluate1': 'Starting the AI scorer...',
  'room.wait.evaluate2': 'Reading and analysing your answers...',
  'room.wait.evaluate3': 'Comparing with reference answers...',
  'room.wait.evaluate4': 'Scoring each criterion...',
  'room.wait.evaluate5': 'Summarising feedback and improvement suggestions...',
  'room.wait.evaluate6': 'Results are almost ready, please wait a little longer...',

  'room.exam.unanswered': 'You have not answered question {number}. Please complete it before submitting.',
  'room.exam.submitFailed': 'Something went wrong while submitting. Please try again.',
  'room.exam.timeLeft': 'Time left',
  'room.exam.progress': 'Progress',
  'room.exam.saving': 'Saving...',
  'room.exam.saved': 'Saved',
  'room.exam.submit': 'Submit',
  'room.exam.intro': 'Mock interview session based on your JD and CV: opening → projects in your CV → JD technical → real-world scenario.',
  'room.exam.introWithTitle':
    'Mock interview session for the {title} position based on your JD and CV: opening → projects in your CV → JD technical → real-world scenario.',
  'room.exam.questionList': 'Questions',
  'room.exam.current': 'Selected',
  'room.exam.answered': 'Answered',
  'room.exam.notAnswered': 'Not answered',
  'room.exam.pickQuestion': 'Please choose a question from the list.',
  'room.exam.questionTitle': 'Question {number}',
  'room.exam.yourAnswer': 'Your answer',
  'room.exam.answerPlaceholder': 'Type your answer here...',

  'room.chars': '{count} characters',
  'room.chat.intro': 'Mock interview based on your JD and CV. The interviewer will follow up based on your answers.',
  'room.chat.introWithTitle':
    'Mock interview for the {title} position based on your JD and CV. The interviewer will follow up based on your answers.',
};

export const room = { vi, en } satisfies DictionaryModule<typeof vi>;
