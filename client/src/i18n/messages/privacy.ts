// Tác dụng: Chuỗi giao diện trang Chính sách quyền riêng tư /privacy (PRIVACY-1): dữ liệu thu thập, mục đích, bên thứ ba,
//   thời gian lưu, quyền của người dùng, bảo mật. Nội dung phải khớp code và docs/data-retention.md: sửa hành vi dữ liệu
//   thì sửa trang này và tăng PRIVACY_POLICY_VERSION (pages/PrivacyPolicyPage.tsx).
import type { DictionaryModule } from './module';

const vi = {
  'privacy.title': 'Chính sách quyền riêng tư',
  'privacy.meta': 'Phiên bản {version} · Hiệu lực từ {date}',
  'privacy.intro':
    'ME AI Interview là ứng dụng luyện phỏng vấn IT bằng AI. Trang này cho biết hệ thống thu thập dữ liệu gì, dùng để làm gì, gửi cho ai, giữ trong bao lâu và bạn có những quyền gì. Chính sách được soạn theo các yêu cầu của Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.',

  'privacy.collect.title': '1. Dữ liệu hệ thống thu thập',
  'privacy.collect.account':
    'Tài khoản: email, họ tên và mật khẩu (chỉ lưu dạng băm, không ai đọc được mật khẩu gốc), hoặc tài khoản Google nếu bạn đăng nhập bằng Google. Các thông tin hồ sơ bạn tự điền như trình độ, GitHub, LinkedIn, giới thiệu.',
  'privacy.collect.documents':
    'CV và JD: file PDF/DOCX gốc chỉ nằm trong bộ nhớ trong lúc xử lý và không được lưu. Hệ thống lưu kết quả bóc tách có cấu trúc (kỹ năng, kinh nghiệm, dự án), kể cả các gạch đầu dòng mô tả công việc trong mục kinh nghiệm để điền sẵn bản "CV theo JD" của bạn. Email, số điện thoại và đường link trong CV được che trước khi lưu và trước khi gửi cho AI; tên công ty không được lưu.',
  'privacy.collect.tailored':
    'CV theo JD: nội dung bạn viết trong trình soạn CV được lưu và dùng để đặt câu hỏi khi bạn luyện phỏng vấn cho vị trí đó. Thông tin liên hệ (họ tên, email, số điện thoại, đường dẫn) chỉ lưu trong trình duyệt của bạn, không gửi lên máy chủ.',
  'privacy.collect.interview': 'Phỏng vấn: câu hỏi, câu trả lời của bạn, điểm, nhận xét và lộ trình học.',
  'privacy.collect.voice':
    'Giọng nói (chỉ khi bạn bật): đoạn ghi âm được gửi đi để chuyển thành chữ rồi bỏ, không được lưu. Hệ thống chỉ lưu phần chữ bạn gửi làm câu trả lời.',
  'privacy.collect.camera':
    'Camera trong phòng gọi video: hình ảnh chỉ hiện trên máy của bạn, không được gửi lên máy chủ hay ghi lại.',
  'privacy.collect.logs':
    'Nhật ký kỹ thuật: chỉ ghi mã lỗi, độ dài và mã băm, không chứa nội dung CV, câu trả lời hay câu lệnh gửi AI.',

  'privacy.purpose.title': '2. Mục đích sử dụng',
  'privacy.purpose.body':
    'Dữ liệu chỉ dùng để: tính độ phù hợp giữa CV và JD, chọn và cá nhân hoá câu hỏi phỏng vấn, chấm điểm và nhận xét câu trả lời, thống kê tiến bộ của chính bạn. Hệ thống không dùng dữ liệu của bạn cho quảng cáo, không bán và không chia sẻ cho nhà tuyển dụng.',

  'privacy.thirdParty.title': '3. Bên thứ ba xử lý dữ liệu',
  'privacy.thirdParty.gemini':
    'Google Gemini (AI): nhận văn bản CV/JD đã che thông tin liên hệ, câu hỏi và câu trả lời để bóc tách, cá nhân hoá câu hỏi và chấm điểm; nhận đoạn ghi âm giọng nói để chuyển thành chữ.',
  'privacy.thirdParty.tts':
    'Google Cloud Text-to-Speech: nhận văn bản câu hỏi để đọc thành giọng của người phỏng vấn ảo.',
  'privacy.thirdParty.avatar':
    'Máy chủ người phỏng vấn ảo (trên Google Cloud): chỉ nhận âm thanh giọng người phỏng vấn, không nhận hình ảnh hay giọng nói của bạn.',
  'privacy.thirdParty.other': 'Google Sign-In (nếu bạn đăng nhập bằng Google) và dịch vụ email (gửi mã xác thực khi đặt lại mật khẩu).',
  'privacy.thirdParty.abroad': 'Các dịch vụ trên có thể xử lý dữ liệu ở máy chủ đặt ngoài Việt Nam.',

  'privacy.retention.title': '4. Thời gian lưu',
  'privacy.retention.main':
    'Hồ sơ CV/JD đã bóc tách, báo cáo độ phù hợp, CV theo JD và kết quả phỏng vấn: lưu cho tới khi bạn xoá tài khoản. Hệ thống chưa tự động xoá dữ liệu theo thời hạn.',
  'privacy.retention.cache': 'Bộ đệm kết quả chấm điểm (để nộp lại cùng bài thì ra cùng điểm): tự xoá sau 30 ngày.',
  'privacy.retention.logs': 'Nhật ký kỹ thuật: 30 ngày. Bản sao lưu cơ sở dữ liệu: tối đa 90 ngày.',

  'privacy.rights.title': '5. Quyền của bạn',
  'privacy.rights.view': 'Xem và sửa thông tin hồ sơ ở trang {profile}.',
  'privacy.rights.withdraw':
    'Thu hồi đồng ý xử lý dữ liệu CV bất kỳ lúc nào ở trang {profile}. Sau khi thu hồi, bạn không tải CV mới được; các CV đã tải vẫn còn cho tới khi bạn xoá tài khoản.',
  'privacy.rights.delete':
    'Xoá tài khoản ở trang {profile}: toàn bộ dữ liệu của bạn (CV, JD, báo cáo, phiên phỏng vấn, kết quả) bị xoá trong một lần. Chỉ còn lại nhật ký quản trị không chứa nội dung, nhật ký kỹ thuật đã ẩn danh và bản sao lưu cho tới khi hết hạn.',

  'privacy.security.title': '6. Bảo mật',
  'privacy.security.body':
    'Mật khẩu được băm trước khi lưu; phiên đăng nhập dùng cookie HttpOnly mà mã JavaScript trên trang không đọc được. Mỗi người chỉ truy cập được dữ liệu của chính mình. Quản trị viên chỉ xem số liệu tổng hợp, không xem nội dung CV hay câu trả lời phỏng vấn.',

  'privacy.changes.title': '7. Thay đổi chính sách',
  'privacy.changes.body': 'Khi chính sách thay đổi, phiên bản và ngày hiệu lực ở đầu trang sẽ được cập nhật.',

  'privacy.link': 'Chính sách quyền riêng tư',
  'privacy.profilePage': 'Hồ sơ cá nhân',
  'privacy.registerNotice': 'Khi đăng ký, bạn xác nhận đã đọc {policy}.',
};

const en = {
  'privacy.title': 'Privacy policy',
  'privacy.meta': 'Version {version} · Effective from {date}',
  'privacy.intro':
    'ME AI Interview is an AI-powered IT interview practice app. This page explains what data the system collects, what it is used for, who it is sent to, how long it is kept and what rights you have. It follows the requirements of Vietnam\'s Decree 13/2023/ND-CP on personal data protection.',

  'privacy.collect.title': '1. Data the system collects',
  'privacy.collect.account':
    'Account: e-mail, full name and password (stored only as a hash, nobody can read the original), or your Google account if you sign in with Google. Profile details you fill in yourself, such as level, GitHub, LinkedIn and bio.',
  'privacy.collect.documents':
    'CV and JD: the original PDF/DOCX file is only held in memory while it is processed and is never stored. The system keeps the structured extraction (skills, experience, projects), including the bullet lines under each job, so your "CV tailored to the JD" starts pre-filled. E-mail addresses, phone numbers and links in the CV are masked before storage and before anything is sent to the AI; company names are not stored.',
  'privacy.collect.tailored':
    'Tailored CV: the text you write in the CV editor is stored and used to ask questions when you practise for that role. Contact details (name, e-mail, phone, links) stay in your browser only and are never sent to the server.',
  'privacy.collect.interview': 'Interviews: the questions, your answers, scores, feedback and learning path.',
  'privacy.collect.voice':
    'Voice (only if you turn it on): the recording is sent for transcription and then discarded, never stored. Only the text you submit as your answer is kept.',
  'privacy.collect.camera':
    'Camera in the video call: the picture is shown only on your own device; it is never sent to the server or recorded.',
  'privacy.collect.logs':
    'Technical logs: only error codes, lengths and hashes, never the content of your CV, answers or AI prompts.',

  'privacy.purpose.title': '2. Purpose',
  'privacy.purpose.body':
    'Your data is used only to: calculate how well your CV fits the JD, choose and personalise interview questions, score and comment on your answers, and show your own progress. It is not used for advertising, not sold and not shared with employers.',

  'privacy.thirdParty.title': '3. Third parties that process data',
  'privacy.thirdParty.gemini':
    'Google Gemini (AI): receives the CV/JD text with contact details masked, the questions and your answers, to extract data, personalise questions and score answers; receives voice recordings to transcribe them.',
  'privacy.thirdParty.tts': 'Google Cloud Text-to-Speech: receives the question text to read it out in the virtual interviewer\'s voice.',
  'privacy.thirdParty.avatar':
    'Virtual interviewer server (on Google Cloud): receives only the interviewer\'s voice audio, never your picture or your voice.',
  'privacy.thirdParty.other': 'Google Sign-In (if you sign in with Google) and an e-mail service (to send password-reset codes).',
  'privacy.thirdParty.abroad': 'These services may process data on servers located outside Vietnam.',

  'privacy.retention.title': '4. Retention',
  'privacy.retention.main':
    'Extracted CV/JD profiles, fit reports, tailored CVs and interview results: kept until you delete your account. The system does not yet delete data automatically after a fixed period.',
  'privacy.retention.cache': 'Scoring cache (so that resubmitting the same answers gives the same score): deleted automatically after 30 days.',
  'privacy.retention.logs': 'Technical logs: 30 days. Database backups: at most 90 days.',

  'privacy.rights.title': '5. Your rights',
  'privacy.rights.view': 'View and edit your profile on the {profile} page.',
  'privacy.rights.withdraw':
    'Withdraw your consent to CV processing at any time on the {profile} page. After that you cannot upload new CVs; CVs already uploaded remain until you delete your account.',
  'privacy.rights.delete':
    'Delete your account on the {profile} page: all your data (CVs, JDs, reports, interview sessions, results) is deleted at once. Only admin audit entries without content, anonymised technical logs and backups remain until they expire.',

  'privacy.security.title': '6. Security',
  'privacy.security.body':
    'Passwords are hashed before storage; your sign-in session uses an HttpOnly cookie that scripts on the page cannot read. Each user can only access their own data. Administrators see aggregate figures only, never the content of CVs or interview answers.',

  'privacy.changes.title': '7. Changes',
  'privacy.changes.body': 'When this policy changes, the version and effective date at the top of the page are updated.',

  'privacy.link': 'Privacy policy',
  'privacy.profilePage': 'Profile',
  'privacy.registerNotice': 'By signing up, you confirm that you have read the {policy}.',
};

export const privacy = { vi, en } satisfies DictionaryModule<typeof vi>;
