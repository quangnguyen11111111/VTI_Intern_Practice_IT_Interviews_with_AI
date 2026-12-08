// Tác dụng: Chuỗi giao diện trang chủ "/" và chân trang (footer) dùng ở mọi trang (F-13 đợt 3).
import type { DictionaryModule } from './module';

const vi = {
  'home.preview.room': 'Phòng phỏng vấn · Frontend Developer',
  'home.preview.live': 'ĐANG DIỄN RA',
  'home.preview.question': 'JD yêu cầu tối ưu hiệu năng React. Bạn hãy giải thích khi nào {code} thực sự cần, và khi nào nó là thừa?',
  'home.preview.you': 'Bạn',
  'home.preview.fit': 'Độ phù hợp với JD',
  'home.preview.gap': '! Tối ưu hiệu năng',
  'home.preview.badge1Top': 'Nhận xét ngay',
  'home.preview.badge1Bottom': 'sau từng câu trả lời',
  'home.preview.badge2Top': 'Câu hỏi bám theo',
  'home.preview.badge2Bottom': 'đúng chỗ CV còn thiếu',

  'home.hero.tag': 'Luyện phỏng vấn IT cùng AI · bám sát JD thật',
  'home.hero.title1': 'Đối Chiếu CV Với JD',
  'home.hero.title2': 'Trước Khi Phỏng Vấn',
  'home.hero.description':
    'Tải JD bạn muốn ứng tuyển và CV của bạn lên. Hệ thống chỉ ra bạn đã đạt bao nhiêu phần yêu cầu, CV cần sửa chỗ nào, cần học thêm gì — rồi phỏng vấn bạn đúng vào những chỗ đó.',
  'home.hero.cta': 'Đối chiếu CV với JD ngay',
  'home.hero.viewHistory': 'Xem lịch sử',
  'home.hero.registerFree': 'Đăng ký miễn phí',
  'home.hero.point1': 'Câu hỏi sinh từ JD thật',
  'home.hero.point2': 'Chấm điểm đa chiều',
  'home.hero.point3': 'Lộ trình học sau mỗi buổi',

  'home.features.eyebrow': 'Vì sao hiệu quả',
  'home.features.title': 'Tại sao chọn ME AI Interview?',
  'home.features.subtitle': 'Những tính năng vượt trội giúp bạn chuẩn bị tốt nhất cho buổi phỏng vấn thực tế.',
  'home.features.multi.title': 'Đánh giá đa chiều',
  'home.features.multi.desc': 'AI phân tích câu trả lời dựa trên kỹ năng chuyên môn, kỹ năng giải quyết vấn đề và kỹ năng giao tiếp.',
  'home.features.realistic.title': 'Mô phỏng thực tế',
  'home.features.realistic.desc': 'Bộ câu hỏi được sinh ra động (dynamic) dựa trên Job Description (JD) thực tế của các doanh nghiệp.',
  'home.features.learning.title': 'Lộ trình học tập',
  'home.features.learning.desc': 'Nhận đề xuất cải thiện cụ thể sau mỗi lần phỏng vấn, giúp bạn lấp đầy lỗ hổng kiến thức nhanh chóng.',

  'home.steps.eyebrow': 'Quy trình',
  'home.steps.title': 'Đối chiếu → Phỏng vấn → Cải thiện',
  'home.steps.subtitle': 'Ba bước để biết bạn đang đứng ở đâu trước khi phỏng vấn, chứ không chỉ đoán.',
  'home.steps.match.title': 'Đối chiếu CV với JD',
  'home.steps.match.desc': 'Tải JD và CV lên, hệ thống chỉ ra bạn đạt bao nhiêu phần yêu cầu và CV cần sửa gì.',
  'home.steps.interview.title': 'Phỏng vấn đúng chỗ cần',
  'home.steps.interview.desc': 'AI đặt câu hỏi bám vào đúng phần giao giữa JD và CV của bạn, không hỏi lan man.',
  'home.steps.improve.title': 'Cải thiện & học thêm',
  'home.steps.improve.desc': 'Nhận lộ trình học cụ thể, độ phù hợp ước tính được cập nhật lại sau mỗi buổi.',

  'home.cta.title': 'Sẵn sàng để bắt đầu hành trình của bạn?',
  'home.cta.description':
    'Gia nhập cùng hàng ngàn ứng viên khác đang sử dụng hệ thống của chúng tôi để chuẩn bị cho cơ hội nghề nghiệp tiếp theo.',
  'home.cta.button': 'Tạo tài khoản miễn phí',

  'footer.tagline':
    'Hệ thống mô phỏng phỏng vấn IT thông minh với Trí Tuệ Nhân Tạo. Nâng cao kỹ năng và sự tự tin của bạn trước nhà tuyển dụng thực tế.',
  'footer.quickLinks': 'Liên kết nhanh',
  'footer.interviewNow': 'Phỏng vấn ngay',
  'footer.support': 'Hỗ trợ',
  'footer.guide': 'Hướng dẫn sử dụng',
  'footer.faq': 'Câu hỏi thường gặp',
  'footer.privacy': 'Chính sách bảo mật',
  'footer.terms': 'Điều khoản dịch vụ',
} as const;

const en = {
  'home.preview.room': 'Interview room · Frontend Developer',
  'home.preview.live': 'LIVE',
  'home.preview.question': 'The JD asks for React performance tuning. Explain when {code} is really needed, and when it is unnecessary?',
  'home.preview.you': 'You',
  'home.preview.fit': 'Fit with the JD',
  'home.preview.gap': '! Performance tuning',
  'home.preview.badge1Top': 'Instant feedback',
  'home.preview.badge1Bottom': 'after every answer',
  'home.preview.badge2Top': 'Questions target',
  'home.preview.badge2Bottom': 'exactly what your CV lacks',

  'home.hero.tag': 'Practise IT interviews with AI · grounded in real JDs',
  'home.hero.title1': 'Match Your CV To The JD',
  'home.hero.title2': 'Before The Interview',
  'home.hero.description':
    'Upload the JD you are applying for and your CV. The system shows how much of the requirements you meet, what to fix in your CV and what to learn — then interviews you on exactly those points.',
  'home.hero.cta': 'Match my CV with a JD now',
  'home.hero.viewHistory': 'View history',
  'home.hero.registerFree': 'Sign up for free',
  'home.hero.point1': 'Questions generated from real JDs',
  'home.hero.point2': 'Multi-dimensional scoring',
  'home.hero.point3': 'Learning path after every session',

  'home.features.eyebrow': 'Why it works',
  'home.features.title': 'Why choose ME AI Interview?',
  'home.features.subtitle': 'Standout features that help you prepare best for a real interview.',
  'home.features.multi.title': 'Multi-dimensional assessment',
  'home.features.multi.desc': 'The AI analyses your answers on technical expertise, problem solving and communication.',
  'home.features.realistic.title': 'Realistic simulation',
  'home.features.realistic.desc': 'Questions are generated dynamically from real companies’ Job Descriptions (JD).',
  'home.features.learning.title': 'Learning path',
  'home.features.learning.desc': 'Get concrete improvement suggestions after each interview to close knowledge gaps fast.',

  'home.steps.eyebrow': 'How it works',
  'home.steps.title': 'Match → Interview → Improve',
  'home.steps.subtitle': 'Three steps to know where you stand before the interview, instead of guessing.',
  'home.steps.match.title': 'Match your CV with the JD',
  'home.steps.match.desc': 'Upload the JD and your CV; the system shows how much of the requirements you meet and what to fix.',
  'home.steps.interview.title': 'Interview where it matters',
  'home.steps.interview.desc': 'The AI asks questions on the overlap between the JD and your CV, without rambling.',
  'home.steps.improve.title': 'Improve & keep learning',
  'home.steps.improve.desc': 'Get a concrete learning path; your estimated fit is updated after every session.',

  'home.cta.title': 'Ready to start your journey?',
  'home.cta.description': 'Join thousands of other candidates using our system to prepare for their next career opportunity.',
  'home.cta.button': 'Create a free account',

  'footer.tagline':
    'A smart AI-powered IT interview simulator. Build your skills and confidence before facing real recruiters.',
  'footer.quickLinks': 'Quick links',
  'footer.interviewNow': 'Interview now',
  'footer.support': 'Support',
  'footer.guide': 'User guide',
  'footer.faq': 'FAQ',
  'footer.privacy': 'Privacy policy',
  'footer.terms': 'Terms of service',
};

export const home = { vi, en } satisfies DictionaryModule<typeof vi>;
