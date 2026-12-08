// Tác dụng: Chuỗi giao diện của trang chuẩn bị phỏng vấn /setup (F-13 đợt 2): stepper 4 bước JD → CV → Fit → chọn chế
//   độ, công tắc báo cáo Fit, form thủ công, trang bao ngoài.
import type { DictionaryModule } from './module';

const vi = {
  'setup.page.home': 'Trang chủ',
  'setup.page.breadcrumb': 'Đối chiếu CV & JD',
  'setup.page.title': 'Đối chiếu CV & JD',
  'setup.page.subtitle': 'Tải JD và CV → xem bạn đứng ở đâu, tạo CV theo đúng JD → luyện phỏng vấn vào đúng chỗ còn thiếu.',

  'setup.step.jd': 'Tải JD',
  'setup.step.cv': 'Tải CV',
  'setup.step.fit': 'Báo cáo độ phù hợp',
  'setup.step.mode': 'Chọn chế độ & bắt đầu',
  'setup.step.skipped': 'Đã tắt',
  'setup.form.backToFlow': 'Quay lại luồng Đối chiếu CV với JD',
  'setup.form.manualTitle': 'Tùy Chỉnh Thủ Công',
  'setup.form.manualSubtitle': 'Chọn chức danh, trình độ và công nghệ để bắt đầu ngay',
  'setup.form.loadingConfig': 'Đang tải cấu hình hệ thống...',
  'setup.form.flowTitle': '4 bước, khoảng 3 phút',
  'setup.form.flowSubtitle': 'Bạn nhận báo cáo độ phù hợp, bản CV theo JD để tải về và buổi phỏng vấn luyện tập.',
  'setup.form.skipToManual': 'Bỏ qua, chọn thủ công',

  'setup.mode.recommended': 'Gợi ý cho bạn',

  'setup.fitToggle.label': 'Đánh giá độ phù hợp giữa CV và JD',
  'setup.fitToggle.on':
    'Bật: sau khi tải CV, bạn sẽ xem báo cáo độ phù hợp (điểm, kỹ năng còn thiếu, gợi ý sửa CV) trước khi phỏng vấn.',
  'setup.fitToggle.off':
    'Tắt: bỏ qua báo cáo, đi thẳng tới bước chọn chế độ. Câu hỏi phỏng vấn vẫn bám theo JD và CV của bạn.',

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
    'Tôi đồng ý cho hệ thống xử lý dữ liệu cá nhân trong CV (kỹ năng, kinh nghiệm, thông tin liên hệ đã được ẩn danh hóa) để tính độ phù hợp với JD. Bạn có thể thu hồi đồng ý này bất kỳ lúc nào trong trang {profile}.',
  'setup.cv.profilePage': 'Hồ sơ cá nhân',

  'setup.fit.comparing': 'Đang đối chiếu CV với JD...',
  'setup.fit.continue': 'Luyện phỏng vấn các điểm này',

  'setup.start.fitDisabled': 'Bạn đã tắt báo cáo độ phù hợp. Câu hỏi phỏng vấn vẫn được chọn theo JD và CV đã tải.',
  'setup.start.viewFit': 'Xem báo cáo độ phù hợp',
  'setup.start.modeTitle': 'Bước 4 — Chọn chế độ luyện tập',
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
  'setup.start.starting': 'Đang khởi tạo phòng phỏng vấn...',
  'setup.start.start': 'Bắt đầu phỏng vấn',

  'setup.error.loadConfig': 'Không thể lấy dữ liệu cấu hình. Vui lòng tải lại trang.',
  'setup.error.techRequired': 'Vui lòng chọn ít nhất một công nghệ (Tech Stack).',
  'setup.error.noSessionId': 'Không lấy được ID phiên phỏng vấn.',
  'setup.error.createFailed': 'Đã có lỗi xảy ra. Vui lòng thử lại sau.',
  'setup.error.jdFileRequired': 'Vui lòng chọn file Job Description (JD).',
  'setup.error.jdUploadFailed': 'Đã có lỗi xảy ra trong quá trình tải lên JD.',
} as const;

const en = {
  'setup.page.home': 'Home',
  'setup.page.breadcrumb': 'CV & JD match',
  'setup.page.title': 'CV & JD match',
  'setup.page.subtitle': 'Upload a JD and your CV → see where you stand, tailor your CV to the JD → practise interviews on exactly what is missing.',

  'setup.step.jd': 'Upload JD',
  'setup.step.cv': 'Upload CV',
  'setup.step.fit': 'Fit report',
  'setup.step.mode': 'Choose mode & start',
  'setup.step.skipped': 'Off',
  'setup.form.backToFlow': 'Back to the CV vs JD flow',
  'setup.form.manualTitle': 'Manual Setup',
  'setup.form.manualSubtitle': 'Pick a position, level and technologies to start right away',
  'setup.form.loadingConfig': 'Loading system configuration...',
  'setup.form.flowTitle': '4 steps, about 3 minutes',
  'setup.form.flowSubtitle': 'You get a fit report, a JD-tailored CV to download and a practice interview.',
  'setup.form.skipToManual': 'Skip, set up manually',

  'setup.mode.recommended': 'Recommended for you',

  'setup.fitToggle.label': 'Assess how well your CV fits the JD',
  'setup.fitToggle.on':
    'On: after uploading your CV you will see a fit report (score, missing skills, CV suggestions) before the interview.',
  'setup.fitToggle.off':
    'Off: skip the report and go straight to choosing a mode. Interview questions still follow your JD and CV.',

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
    'I agree to let the system process the personal data in my CV (skills, experience; contact details are anonymised) to calculate the fit with the JD. You can withdraw this consent at any time on the {profile} page.',
  'setup.cv.profilePage': 'Profile',

  'setup.fit.comparing': 'Comparing your CV with the JD...',
  'setup.fit.continue': 'Practise these points in an interview',

  'setup.start.fitDisabled': 'You turned off the fit report. Interview questions are still chosen from the uploaded JD and CV.',
  'setup.start.viewFit': 'View fit report',
  'setup.start.modeTitle': 'Step 4 — Choose a practice mode',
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
  'setup.start.starting': 'Preparing the interview room...',
  'setup.start.start': 'Start interview',

  'setup.error.loadConfig': 'Could not load configuration data. Please reload the page.',
  'setup.error.techRequired': 'Please choose at least one technology (Tech Stack).',
  'setup.error.noSessionId': 'Could not get the interview session ID.',
  'setup.error.createFailed': 'Something went wrong. Please try again later.',
  'setup.error.jdFileRequired': 'Please choose a Job Description (JD) file.',
  'setup.error.jdUploadFailed': 'Something went wrong while uploading the JD.',
};

export const setup = { vi, en } satisfies DictionaryModule<typeof vi>;
