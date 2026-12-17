// Tác dụng: Chuỗi giao diện của trang "Trải nghiệm phỏng vấn" /setup (F-13 đợt 2): stepper 3 bước JD → CV → chọn chế
//   độ & bắt đầu (không có báo cáo độ phù hợp), form thủ công, trang bao ngoài.
import type { DictionaryModule } from './module';

const vi = {
  'setup.page.home': 'Trang chủ',
  'setup.page.breadcrumb': 'Trải nghiệm phỏng vấn',
  'setup.page.title': 'Trải nghiệm phỏng vấn',
  'setup.page.subtitle': 'Tải JD và CV → AI phỏng vấn bạn bám theo đúng yêu cầu của JD và kinh nghiệm trong CV.',

  'setup.step.jd': 'Tải JD',
  'setup.step.cv': 'Tải CV',
  'setup.step.mode': 'Chọn chế độ & bắt đầu',
  'setup.form.backToFlow': 'Quay lại luồng phỏng vấn theo JD & CV',
  'setup.form.manualTitle': 'Tùy Chỉnh Thủ Công',
  'setup.form.manualSubtitle': 'Chọn chức danh, trình độ và công nghệ để bắt đầu ngay',
  'setup.form.loadingConfig': 'Đang tải cấu hình hệ thống...',
  'setup.form.flowTitle': '3 bước, khoảng 2 phút',
  'setup.form.flowSubtitle': 'Tải JD và CV, chọn chế độ luyện tập rồi vào phòng phỏng vấn. Muốn xem CV khớp JD bao nhiêu và sửa CV, dùng mục "Đối chiếu CV & JD".',
  'setup.form.skipToManual': 'Bỏ qua, chọn thủ công',
  'setup.carried.loading': 'Đang mở JD và CV vừa đối chiếu...',
  'setup.carried.title': 'Phỏng vấn theo JD và CV bạn vừa đối chiếu',
  'setup.carried.change': 'Chọn JD / CV khác',
  'setup.carried.back': 'Quay lại sửa CV',

  'setup.mode.recommended': 'Gợi ý cho bạn',

  'setup.manual.position': 'Chức danh ứng tuyển',
  'setup.manual.positionRequired': 'Vui lòng chọn chức danh',
  'setup.manual.positionPlaceholder': '-- Click để chọn chức danh của bạn --',
  'setup.manual.level': 'Trình độ chuyên môn',
  'setup.manual.levelRequired': 'Vui lòng chọn cấp độ',
  'setup.manual.levelEmpty': 'Dữ liệu cấp độ trống.',
  'setup.manual.tech': 'Bộ kỹ năng & Công nghệ',
  'setup.manual.multiSelect': 'Chọn nhiều',
  'setup.manual.pickPositionFirst': 'Vui lòng chọn chức danh để xem công nghệ tương ứng',
  'setup.manual.starting': 'Đang thiết lập...',
  'setup.manual.start': 'Bắt Đầu Phỏng Vấn Ngay',

  'setup.jd.extracted': 'Đã trích xuất {count} yêu cầu từ JD “{label}”.',
  'setup.jd.checkHint': 'Hãy kiểm tra và sửa lại nếu AI đọc sai trước khi tính độ phù hợp.',
  'setup.jd.title': 'Bước 1 — Tải Job Description (JD)',
  'setup.jd.description': 'Tải file PDF/DOCX, dán văn bản JD, hoặc chọn một JD bạn đã nộp trước đây.',

  'setup.cv.extracted': 'Đã trích xuất {count} kỹ năng từ CV “{label}”.',
  'setup.cv.checkHint': 'Hãy xóa những kỹ năng AI nhận sai, hoặc sửa số năm/độ mạnh nếu cần.',
  'setup.cv.title': 'Bước 2 — Tải CV của bạn',
  'setup.cv.description': 'Tải file PDF/DOCX, dán văn bản CV, hoặc chọn một CV bạn đã nộp trước đây.',
  'setup.cv.consentRequired': 'Cần đồng ý xử lý dữ liệu CV ở trên trước khi tải lên.',
  'setup.cv.consent':
    'Tôi đồng ý cho hệ thống xử lý dữ liệu cá nhân trong CV (kỹ năng, kinh nghiệm, dự án) để tính độ phù hợp với JD và cá nhân hoá câu hỏi. Email và số điện thoại được che trước khi lưu; nội dung CV được gửi tới Google Gemini để bóc tách và có thể được xử lý ngoài Việt Nam. Xem {policy}. Bạn có thể thu hồi đồng ý bất kỳ lúc nào ở trang {profile}.',
  'setup.cv.profilePage': 'Hồ sơ cá nhân',


  'setup.start.modeTitle': 'Bước 3 — Chọn chế độ luyện tập',
  'setup.start.modeNote':
    '* Buổi phỏng vấn mô phỏng đi theo trình tự: giới thiệu bản thân → dự án trong CV của bạn → câu hỏi kỹ thuật theo yêu cầu JD → tình huống thực tế. Chế độ luyện tập quyết định câu hỏi kỹ thuật xoáy vào kỹ năng bạn đã có hay phần còn thiếu so với JD.',
  'setup.start.techTitle': 'Xác nhận công nghệ sẽ luyện tập',
  'setup.start.suggesting': 'Đang gợi ý từ JD của bạn...',
  'setup.start.prefilled': 'Đã điền sẵn theo JD. Bạn có thể chỉnh lại nếu cần.',
  'setup.start.prefilledWithTitle': 'Đã điền sẵn theo JD ({title}). Bạn có thể chỉnh lại nếu cần.',
  'setup.start.pickManually': 'Chọn chức danh, trình độ và công nghệ phù hợp với JD của bạn.',
  'setup.start.position': 'Chức danh',
  'setup.start.positionPlaceholder': '-- Chọn chức danh --',
  'setup.start.level': 'Trình độ',
  'setup.start.tech': 'Công nghệ',
  'setup.start.pickPositionFirst': 'Chọn chức danh để xem danh sách công nghệ.',
  'setup.start.usesEditedCv':
    'Câu hỏi sẽ dựa trên CV bạn đã sửa cho vị trí này. Câu nào bạn mới viết thêm có thể được hỏi kỹ, hãy chuẩn bị ví dụ cụ thể.',
  'setup.start.missingInCv': 'CV chưa có',
  'setup.start.missingInCvHint': 'Công nghệ CV đã có được xếp trước. Ô ghi "CV chưa có" là phần JD yêu cầu mà CV chưa thể hiện, người phỏng vấn có thể hỏi tới phần này.',
  'setup.start.starting': 'Đang khởi tạo phòng phỏng vấn...',
  'setup.start.start': 'Bắt đầu phỏng vấn',

  'setup.error.restoreFit': 'Không mở lại được JD và CV vừa đối chiếu. Hãy chọn lại ở thẻ "Bản đã lưu".',
  'setup.error.loadConfig': 'Không thể lấy dữ liệu cấu hình. Vui lòng tải lại trang.',
  'setup.error.techRequired': 'Vui lòng chọn ít nhất một công nghệ (Tech Stack).',
  'setup.error.noSessionId': 'Không lấy được ID phiên phỏng vấn.',
  'setup.error.createFailed': 'Đã có lỗi xảy ra. Vui lòng thử lại sau.',
  'setup.error.jdFileRequired': 'Vui lòng chọn file Job Description (JD).',
  'setup.error.jdUploadFailed': 'Đã có lỗi xảy ra trong quá trình tải lên JD.',
} as const;

const en = {
  'setup.page.home': 'Home',
  'setup.page.breadcrumb': 'Interview practice',
  'setup.page.title': 'Interview practice',
  'setup.page.subtitle': 'Upload a JD and your CV → the AI interviews you on exactly what the JD asks and what your CV shows.',

  'setup.step.jd': 'Upload JD',
  'setup.step.cv': 'Upload CV',
  'setup.step.mode': 'Choose mode & start',
  'setup.form.backToFlow': 'Back to the JD & CV interview flow',
  'setup.form.manualTitle': 'Manual Setup',
  'setup.form.manualSubtitle': 'Pick a position, level and technologies to start right away',
  'setup.form.loadingConfig': 'Loading system configuration...',
  'setup.form.flowTitle': '3 steps, about 2 minutes',
  'setup.form.flowSubtitle': 'Upload a JD and your CV, choose a practice mode and enter the interview room. To see how well your CV matches and fix it, use "CV & JD match".',
  'setup.form.skipToManual': 'Skip, set up manually',
  'setup.carried.loading': 'Opening the JD and CV you just matched...',
  'setup.carried.title': 'Interview based on the JD and CV you just matched',
  'setup.carried.change': 'Use another JD / CV',
  'setup.carried.back': 'Back to editing the CV',

  'setup.mode.recommended': 'Recommended for you',

  'setup.manual.position': 'Position applied for',
  'setup.manual.positionRequired': 'Please choose a position',
  'setup.manual.positionPlaceholder': '-- Click to choose your position --',
  'setup.manual.level': 'Experience level',
  'setup.manual.levelRequired': 'Please choose a level',
  'setup.manual.levelEmpty': 'No levels available.',
  'setup.manual.tech': 'Skills & Technologies',
  'setup.manual.multiSelect': 'Multiple choice',
  'setup.manual.pickPositionFirst': 'Choose a position to see its technologies',
  'setup.manual.starting': 'Setting up...',
  'setup.manual.start': 'Start Interview Now',

  'setup.jd.extracted': 'Extracted {count} requirements from JD “{label}”.',
  'setup.jd.checkHint': 'Check them and fix anything the AI misread before calculating the fit.',
  'setup.jd.title': 'Step 1 — Upload the Job Description (JD)',
  'setup.jd.description': 'Upload a PDF/DOCX file, paste the JD text, or pick a JD you submitted before.',

  'setup.cv.extracted': 'Extracted {count} skills from CV “{label}”.',
  'setup.cv.checkHint': 'Remove skills the AI got wrong, or adjust years/strength if needed.',
  'setup.cv.title': 'Step 2 — Upload your CV',
  'setup.cv.description': 'Upload a PDF/DOCX file, paste the CV text, or pick a CV you submitted before.',
  'setup.cv.consentRequired': 'Please agree to CV data processing above before uploading.',
  'setup.cv.consent':
    'I agree to let the system process the personal data in my CV (skills, experience, projects) to calculate the fit with the JD and personalise questions. E-mail and phone numbers are masked before storage; the CV content is sent to Google Gemini for extraction and may be processed outside Vietnam. See the {policy}. You can withdraw this consent at any time on the {profile} page.',
  'setup.cv.profilePage': 'Profile',


  'setup.start.modeTitle': 'Step 3 — Choose a practice mode',
  'setup.start.modeNote':
    '* The mock interview follows this order: self-introduction → projects in your CV → technical questions on JD requirements → real-world scenario. The practice mode decides whether technical questions focus on skills you already have or on what is missing compared with the JD.',
  'setup.start.techTitle': 'Confirm the technologies to practise',
  'setup.start.suggesting': 'Suggesting from your JD...',
  'setup.start.prefilled': 'Prefilled from the JD. You can adjust it if needed.',
  'setup.start.prefilledWithTitle': 'Prefilled from the JD ({title}). You can adjust it if needed.',
  'setup.start.pickManually': 'Choose the position, level and technologies that match your JD.',
  'setup.start.position': 'Position',
  'setup.start.positionPlaceholder': '-- Choose a position --',
  'setup.start.level': 'Level',
  'setup.start.tech': 'Technologies',
  'setup.start.pickPositionFirst': 'Choose a position to see the technologies.',
  'setup.start.usesEditedCv':
    'Questions will be based on the CV you edited for this role. The interviewer may dig into any sentence you added, so have concrete examples ready.',
  'setup.start.missingInCv': 'Not in CV',
  'setup.start.missingInCvHint': 'Technologies your CV already shows come first. Items marked "Not in CV" are required by the JD but not shown in your CV, so the interviewer may still ask about them.',
  'setup.start.starting': 'Preparing the interview room...',
  'setup.start.start': 'Start interview',

  'setup.error.restoreFit': 'Could not reopen the JD and CV you just matched. Please pick them again under "Saved".',
  'setup.error.loadConfig': 'Could not load configuration data. Please reload the page.',
  'setup.error.techRequired': 'Please choose at least one technology (Tech Stack).',
  'setup.error.noSessionId': 'Could not get the interview session ID.',
  'setup.error.createFailed': 'Something went wrong. Please try again later.',
  'setup.error.jdFileRequired': 'Please choose a Job Description (JD) file.',
  'setup.error.jdUploadFailed': 'Something went wrong while uploading the JD.',
};

export const setup = { vi, en } satisfies DictionaryModule<typeof vi>;
